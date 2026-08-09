'use strict';
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The app is a single self-contained index.html; the pure logic lives in the
// <script id="logic"> block. Extract and run it to get ThreesLogic.
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const match = html.match(/<script id="logic">([\s\S]*?)<\/script>/);
assert.ok(match, 'could not find <script id="logic"> block in index.html');
vm.runInThisContext(match[1]);
const { computeTotals, computeSettlements, validateRound } = globalThis.ThreesLogic;

const players = [
  { id: 1, name: 'Alice' },
  { id: 2, name: 'Bob' },
  { id: 3, name: 'Cara' }
];

// Totals: wins/losses counted, net = stake * (wins - losses)
{
  const rounds = [
    { winner: 1, loser: 2 },
    { winner: 1, loser: 3 },
    { winner: 2, loser: 1 }
  ];
  const t = computeTotals(players, rounds, 5);
  assert.deepStrictEqual(t[1], { wins: 2, losses: 1, net: 5 });
  assert.deepStrictEqual(t[2], { wins: 1, losses: 1, net: 0 });
  assert.deepStrictEqual(t[3], { wins: 0, losses: 1, net: -5 });
}

// Money is zero-sum across players
{
  const rounds = [
    { winner: 1, loser: 2 },
    { winner: 3, loser: 1 },
    { winner: 2, loser: 3 },
    { winner: 2, loser: 1 }
  ];
  const t = computeTotals(players, rounds, 2.5);
  const sum = players.reduce((s, p) => s + t[p.id].net, 0);
  assert.strictEqual(sum, 0);
}

// Deleting a round and recomputing matches never having played it
{
  const rounds = [
    { winner: 1, loser: 2 },
    { winner: 2, loser: 3 },
    { winner: 3, loser: 1 }
  ];
  const edited = rounds.filter((_, i) => i !== 1);
  assert.deepStrictEqual(
    computeTotals(players, edited, 4),
    computeTotals(players, [rounds[0], rounds[2]], 4)
  );
}

// Rounds referencing removed players are ignored, not crashed on
{
  const t = computeTotals(players, [{ winner: 1, loser: 99 }], 3);
  assert.deepStrictEqual(t[1], { wins: 0, losses: 0, net: 0 });
}

// Settlements: opposite results between a pair cancel out
{
  const s = computeSettlements(
    [{ winner: 1, loser: 2 }, { winner: 2, loser: 1 }],
    5
  );
  assert.deepStrictEqual(s, []);
}

// Settlements: repeated wins accumulate, direction is loser -> winner
{
  const s = computeSettlements(
    [
      { winner: 1, loser: 2 },
      { winner: 1, loser: 2 },
      { winner: 3, loser: 1 }
    ],
    5
  );
  assert.deepStrictEqual(s, [
    { from: 2, to: 1, amount: 10 },
    { from: 1, to: 3, amount: 5 }
  ]);
}

// Settlement payments exactly reproduce every player's net
{
  const rounds = [
    { winner: 2, loser: 1 },
    { winner: 2, loser: 3 },
    { winner: 1, loser: 3 },
    { winner: 3, loser: 2 },
    { winner: 2, loser: 1 }
  ];
  const stake = 3;
  const t = computeTotals(players, rounds, stake);
  const paid = { 1: 0, 2: 0, 3: 0 };
  for (const s of computeSettlements(rounds, stake)) {
    assert.ok(s.amount > 0);
    paid[s.to] += s.amount;
    paid[s.from] -= s.amount;
  }
  for (const p of players) assert.strictEqual(paid[p.id], t[p.id].net);
}

// Round validation
assert.strictEqual(validateRound(1, 2), null);
assert.ok(validateRound(1, 1));
assert.ok(validateRound(null, 2));
assert.ok(validateRound(1, null));

console.log('All tests passed.');
