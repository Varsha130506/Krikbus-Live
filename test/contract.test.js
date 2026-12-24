// Run against a started server: BASE=http://localhost:3000 npm test
import test from 'node:test';
import assert from 'node:assert';
const BASE = process.env.BASE || 'http://localhost:3000';
const call = (path, body, token) => fetch(BASE + path, body && { method: 'POST', body: JSON.stringify(body),
  headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` } });

test('health, ordered replay, roles and locking', async () => {
  assert.deepEqual(await (await call('/api/health')).json(), { status: 'ok' });
  await new Promise(r => setTimeout(r, 6000));
  const { balls } = await (await call('/api/matches/demo/balls?since=0')).json();
  assert.ok(balls.length > 1);
  balls.slice(1).forEach((b, i) => assert.equal(b.seq, balls[i].seq + 1));
  const { token } = await (await call('/api/auth/signup', { email: `t${Date.now()}@x.com`, password: 'secret1', name: 'T' })).json();
  assert.equal((await call('/api/matches/demo/simulate', {}, token)).status, 403);
  assert.equal((await call('/api/matches/demo/predictions', { innings: 1, over: 0, bucket: '0-5' }, token)).status, 409);
});
