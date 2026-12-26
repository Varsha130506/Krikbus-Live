import test from 'node:test';
import assert from 'node:assert';
delete process.env.LLM_API_KEY; // no network in tests
const { answer } = await import('../ai.js');
const s = { score: { team: 'A', runs: 20, wickets: 1, overs: '3.0', runRate: 6.67, target: null },
  runs: { Arjun: 14, Vikram: 6 }, wkts: { Jasprit: 1 }, fours: { Arjun: 2 }, sixes: {} };

test('answers come from stored totals', async () => {
  assert.equal(await answer('How many runs did Arjun score?', s), 'Arjun: 14 runs in this match.');
  assert.equal(await answer('How many wickets has Jasprit taken?', s), 'Jasprit: 1 wickets in this match.');
  assert.equal(await answer('Who is the top scorer?', s), 'Arjun: 14 runs in this match.');
});
test('refuses what the data cannot answer', async () => {
  for (const q of ['What did Arjun average last season?', 'How many runs did Arjun score in over 2?', 'Will Vikram score 50?'])
    assert.match(await answer(q, s), /can't answer/);
});