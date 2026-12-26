import express from 'express';
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';
import { db, all, get, run, refreshBalls, setWatching } from './db.js';
import { connectBus, isHub } from './bus.js';
import { signup, login, requireRole } from './auth.js';
import * as game from './game.js';
import * as ai from './ai.js';

const { ADMIN_EMAIL, ADMIN_PASSWORD, PORT = 3000 } = process.env;
if (!isHub && ADMIN_EMAIL && ADMIN_PASSWORD) try { signup({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: 'Admin' }, 'admin'); } catch {}

const app = express();
app.use(express.json({ limit: '5kb' }), express.static('public'));
// A hub only serves live sockets and replay; all writes go to the primary
app.use('/api', (req, res, next) => !isHub || req.path === '/health' || req.path.endsWith('/balls') ? next()
  : res.status(503).json({ error: 'Use the primary server' }));
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 });
const publicBall = ({ after, ...b }) => ({ ...b, commentary: b.commentary || ai.template(b),
  open: after.done ? { innings: after.innings === 1 ? 2 : 1, over: 1 } : { innings: after.innings, over: b.over + 1 } });
const send = (ws, msg) => ws.readyState === 1 && ws.send(JSON.stringify(msg));
const fanOut = msg => wss.clients.forEach(ws => ws.matchId === 'demo' && send(ws, msg));
const publish = await connectBus(({ msg, ball }) => {
  if (ball) db.prepare('INSERT OR REPLACE INTO balls VALUES(?,?,?,?,?)').run(ball.seq, ball.game, ball.innings, ball.over, JSON.stringify(ball));
  fanOut(msg);
});
const broadcast = (msg, ball) => { fanOut(msg); publish?.({ msg, ball }); };

wss.on('connection', (ws, req) => {
  const q = new URL(req.url, 'http://x').searchParams;
  if (q.get('matchId') !== 'demo') return ws.close(1008, 'Unknown match');
  ws.on('error', () => {});
  // Synchronous replay then subscribe: no ball can slip in between
  if (q.has('since')) game.since(Number(q.get('since')) || 0).forEach(b => send(ws, publicBall(b)));
  ws.matchId = 'demo';
});

const sendSummary = () => ai.summary(game.lastInnings()).then(s => s && broadcast({ type: 'summary', ...s }));

function deliver() {
  setWatching(wss.clients.size > 0 || !!publish);
  const { ball, overEnded } = game.bowl();
  broadcast(publicBall(ball), ball);
  if (overEnded) broadcast({ type: 'leaderboard' });
  if (ball.score && overEnded && game.openOver().over === 1) sendSummary();
  // AI is skipped when nobody is watching, to save the free quota
  if (wss.clients.size || publish) ai.commentary(ball).then(text => {
    if (!text) return;
    const saved = { ...ball, commentary: text };
    run('UPDATE balls SET data=? WHERE seq=?', JSON.stringify(saved), ball.seq);
    broadcast({ type: 'commentary', seq: ball.seq, text }, saved);
  });
  return publicBall(ball);
}

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.post('/api/auth/signup', (req, res) => res.status(201).json(signup(req.body)));
app.post('/api/auth/login', (req, res) => res.json(login(req.body)));
app.get('/api/matches', (req, res) => res.json({ matches: [game.state()] }));
app.param('id', (req, res, next, id) => id === 'demo' ? next() : res.status(404).json({ error: 'Match not found' }));
app.get('/api/matches/:id/balls', (req, res) => res.json({ balls: game.since(Number(req.query.since) || 0).map(publicBall) }));

app.post('/api/matches/:id/predictions', requireRole('fan', 'admin'), (req, res) => {
  const { innings, over, bucket } = req.body || {}, open = game.openOver();
  if (!game.BUCKETS.includes(bucket)) throw [400, 'Bucket must be 0-5, 6-10 or 11+'];
  if (innings !== open.innings || over !== open.over) throw [409, `Locked. Open now: innings ${open.innings}, over ${open.over}`];
  try { run('INSERT INTO predictions VALUES(?,?,?,?,?,NULL)', req.user.id, open.game, innings, over, bucket); }
  catch { throw [409, 'You already predicted this over']; }
  res.status(201).json({ innings, over, bucket });
});
app.get('/api/matches/:id/leaderboard', (req, res) => res.json({ leaderboard: all(
  `SELECT u.name, COALESCE(SUM(p.points),0) points FROM predictions p JOIN users u ON u.id=p.user_id
   GROUP BY u.id ORDER BY points DESC, u.id LIMIT 20`) }));

app.get('/api/matches/:id/summary', async (req, res) => res.json({ summary: await ai.summary(game.lastInnings()) }));

const hits = new Map();
app.get('/api/matches/:id/chat', (req, res) => res.json({ messages: all('SELECT name,text,at FROM chat ORDER BY id DESC LIMIT 50').reverse() }));
app.post('/api/matches/:id/chat', requireRole(), async (req, res) => {
  const now = Date.now(), recent = (hits.get(req.user.id) || []).filter(t => now - t < 10000);
  if (recent.length >= 5) throw [429, 'Slow down: 5 messages per 10 seconds'];
  hits.set(req.user.id, [...recent, now]);
  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 200) throw [400, 'Message must be 1 to 200 characters'];
  if (await ai.isAbusive(text)) throw [422, 'Message blocked by moderation'];
  const msg = { name: req.user.name, text, at: now };
  run('INSERT INTO chat(user_id,name,text,at) VALUES(?,?,?,?)', req.user.id, msg.name, text, now);
  broadcast({ type: 'chat', ...msg });
  res.status(201).json(msg);
});
app.post('/api/matches/:id/ask', requireRole(), async (req, res) => {
  const q = String(req.body?.question || '').slice(0, 200);
  res.json({ answer: await ai.answer(q, game.stats()) });
});
app.post('/api/matches/:id/simulate', requireRole('admin'), (req, res) => res.json(deliver()));
app.use((err, req, res, next) => {
  const [status, error] = Array.isArray(err) ? err : [err.status || 500, 'Something went wrong'];
  if (status === 500) console.error(err);
  res.status(status).json({ error });
});
server.listen(PORT, () => console.log(`Krikbuzz Live on http://localhost:${PORT}`));
if (isHub) await refreshBalls(); else setInterval(deliver, 2500);
