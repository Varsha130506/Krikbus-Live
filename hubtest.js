import WebSocket from 'ws';

const got = { 3000: [], 3001: [] };
for (const port of [3000, 3001]) {
  const ws = new WebSocket(`ws://localhost:${port}/ws?matchId=demo`);
  ws.on('message', d => { const m = JSON.parse(d); if (m.type === 'ball') got[port].push(m.seq); });
}
setTimeout(() => {
  const same = got[3000].filter(s => got[3001].includes(s)).length;
  console.log({ main: got[3000].length, hub: got[3001].length, same });
  process.exit();
}, 15000);