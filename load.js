import WebSocket from 'ws';

const URL = 'wss://krikbus-live.onrender.com/ws?matchId=demo';
const seen = new Map(); // seq -> arrival times
let open = 0;

const clients = Array.from({ length: 50 }, () => {
  const ws = new WebSocket(URL);
  ws.on('open', () => { if (++open === 50) setTimeout(report, 30000); });
  ws.on('message', data => {
    const m = JSON.parse(data);
    if (m.type !== 'ball' || open < 50) return;
    if (!seen.has(m.seq)) seen.set(m.seq, []);
    seen.get(m.seq).push(Date.now());
  });
  ws.on('error', e => console.log('Error:', e.message));
  return ws;
});

function report() {
  const balls = [...seen.values()].slice(1, -1); // skip partial first and last
  const missed = balls.filter(t => t.length !== 50).length;
  const spread = Math.max(...balls.map(t => Math.max(...t) - Math.min(...t)));
  console.log({ balls: balls.length, missed, worstSpreadMs: spread });
  clients.forEach(ws => ws.close());

  // Reconnect check: ask for everything after an older ball
  const since = Math.max(...seen.keys()) - 5;
  const ws = new WebSocket(`${URL}&since=${since}`);
  const got = [];
  ws.on('message', data => { const m = JSON.parse(data); if (m.type === 'ball') got.push(m.seq); });
  setTimeout(() => {
    console.log('Replay in order:', got.length > 5 && got.every((s, i) => s === since + 1 + i));
    ws.close();
  }, 5000);
}