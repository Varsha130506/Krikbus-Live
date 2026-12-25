import test from 'node:test';
import assert from 'node:assert';
// Use a throwaway in-memory database, never the real one
delete process.env.DATABASE_URL;
process.env.DB_FILE = ':memory:';
const { run, all } = await import('../db.js');
const game = await import('../game.js');
const predict = (user, o, bucket) => run('INSERT INTO predictions VALUES(?,?,?,?,?,NULL)', user, o.game, o.innings, o.over, bucket);

test('buckets have the right edges', () => {
  assert.deepEqual([0, 5, 6, 10, 11].map(game.bucketOf), [0, 0, 1, 1, 2]);
});
test('over locks once it starts, and scoring is 10, 3 or 0', () => {
  const open = game.openOver();
  game.BUCKETS.forEach((bucket, i) => predict(i + 1, open, bucket));
  assert.throws(() => predict(1, open, '11+')); // no double prediction
  let total = 0, result;
  do {
    result = game.bowl();
    total += result.ball.runs + result.ball.extras;
    assert.equal(game.openOver().over, open.over + 1);
  } while (!result.overEnded);
  const actual = game.bucketOf(total);
  for (const { user_id, points } of all('SELECT user_id, points FROM predictions'))
    assert.equal(points, [10, 3, 0][Math.abs(user_id - 1 - actual)]);
});
