import { all, get, run } from './db.js';
const TEAMS = [
  { name: 'Chennai Kites', players: ['Arjun','Vikram','Karthik','Rahul','Imran','Suresh','Dinesh','Mohit','Ravi','Ashwin','Natarajan'] },
  { name: 'Mumbai Mariners', players: ['Rohan','Ishaan','Surya','Tilak','Hardik','Krunal','Deepak','Piyush','Jasprit','Akash','Arshad'] }];
const newInnings = (game, innings, target = null) => ({ game, innings, target, runs: 0, wickets: 0, legal: 0, striker: 0, non: 1, done: false });
const last = () => { const r = get('SELECT data FROM balls ORDER BY seq DESC LIMIT 1'); return r && JSON.parse(r.data); };
const next = s => !s ? newInnings(1, 1) : !s.done ? s : s.innings === 1 ? newInnings(s.game, 2, s.runs + 1) : newInnings(s.game + 1, 1);
export const bucketOf = r => r <= 5 ? 0 : r <= 10 ? 1 : 2;
export const BUCKETS = ['0-5', '6-10', '11+'];

// The one over that has not started yet (overs are numbered from 1)
export function openOver() {
  const b = last(), s = next(b?.after);
  return { game: s.game, innings: s.innings, over: !b || b.after.done ? 1 : b.over + 1 };
}
export function bowl() {
  const s = { ...next(last()?.after) };
  const bat = TEAMS[s.innings - 1].players, bowlers = TEAMS[2 - s.innings].players.slice(6);
  const over = Math.floor(s.legal / 6) + 1, ball = s.legal % 6 + 1;
  const batter = bat[s.striker], bowler = bowlers[(over - 1) % 5];
  const roll = Math.random() * 100;
  const wide = roll < 4, wicket = !wide && roll < 9;
  const runs = wide || wicket ? 0 : [0, 1, 2, 3, 4, 6][[35, 68, 78, 80, 92, 100].findIndex(c => Math.random() * 100 < c)];
  const extras = wide ? 1 : 0;
  s.runs += runs + extras;
  if (!wide) s.legal++;
  if (wicket) { s.wickets++; s.striker = Math.min(s.wickets + 1, 10); }
  if (runs % 2) [s.striker, s.non] = [s.non, s.striker];
  if (!wide && s.legal % 6 === 0) [s.striker, s.non] = [s.non, s.striker];
  s.done = s.wickets === 10 || s.legal === 120 || (s.target !== null && s.runs >= s.target);
  const score = { team: TEAMS[s.innings - 1].name, runs: s.runs, wickets: s.wickets, overs: `${Math.floor(s.legal / 6)}.${s.legal % 6}`,
    runRate: s.legal ? +(s.runs * 6 / s.legal).toFixed(2) : 0, target: s.target };
  const seq = (get('SELECT MAX(seq) m FROM balls').m || 0) + 1;
  const b = { type: 'ball', seq, game: s.game, innings: s.innings, over, ball, batter, bowler, runs, extras, wicket, score, after: s };
  run('INSERT INTO balls VALUES(?,?,?,?,?)', seq, s.game, s.innings, over, JSON.stringify(b));
  const overEnded = s.done || (!wide && s.legal % 6 === 0);
  if (overEnded) settle(s.game, s.innings, over);
  return { ball: b, overEnded };
}
const ballsIn = (where, ...a) => all(`SELECT data FROM balls WHERE ${where} ORDER BY seq`, ...a).map(r => JSON.parse(r.data));
export const since = seq => ballsIn('seq>?', seq);
function settle(game, innings, over) {
  const total = ballsIn('game=? AND innings=? AND over=?', game, innings, over).reduce((n, b) => n + b.runs + b.extras, 0);
  const actual = bucketOf(total);
  run(`UPDATE predictions SET points = CASE abs((CASE bucket WHEN '0-5' THEN 0 WHEN '6-10' THEN 1 ELSE 2 END) - ?)
    WHEN 0 THEN 10 WHEN 1 THEN 3 ELSE 0 END WHERE game=? AND innings=? AND over=?`, actual, game, innings, over);
}
export function state() {
  const b = last();
  return { id: 'demo', title: TEAMS.map(t => t.name).join(' vs '), lastSeq: b?.seq || 0, score: b?.score, open: openOver(),
    gameStartSeq: get('SELECT MIN(seq) m FROM balls WHERE game=?', b?.game || 1).m || 1 };
}
// Every number here is computed from stored balls
export function stats() {
  const b = last(); if (!b) return null;
  const balls = ballsIn('game=?', b.game), runs = {}, wkts = {}, fours = {}, sixes = {};
  for (const x of balls) {
    runs[x.batter] = (runs[x.batter] || 0) + x.runs;
    if (x.wicket) wkts[x.bowler] = (wkts[x.bowler] || 0) + 1;
    if (x.runs === 4) fours[x.batter] = (fours[x.batter] || 0) + 1;
    if (x.runs === 6) sixes[x.batter] = (sixes[x.batter] || 0) + 1;
  }
  return { score: b.score, runs, wkts, fours, sixes };
}

// The most recently finished innings, with highlights computed from stored balls
export function lastInnings() {
  const row = get(`SELECT data FROM balls WHERE data LIKE '%"done":true%' ORDER BY seq DESC LIMIT 1`);
  if (!row) return null;
  const end = JSON.parse(row.data);
  const balls = ballsIn('game=? AND innings=?', end.game, end.innings), runs = {}, wkts = {};
  for (const b of balls) {
    runs[b.batter] = (runs[b.batter] || 0) + b.runs;
    if (b.wicket) wkts[b.bowler] = (wkts[b.bowler] || 0) + 1;
  }
  const best = m => Object.entries(m).sort((a, b) => b[1] - a[1])[0];
  const [batter, r] = best(runs), bowler = best(wkts), s = end.score;
  const count = n => balls.filter(b => b.runs === n).length;
  return { key: `${end.game}-${end.innings}`, team: s.team, highlights: [
    `${s.team} finished on ${s.runs}/${s.wickets} in ${s.overs} overs.`,
    `${batter} top-scored with ${r}.`,
    bowler ? `${bowler[0]} took the most wickets: ${bowler[1]}.` : `The innings had ${count(4)} fours and ${count(6)} sixes.`] };
}
