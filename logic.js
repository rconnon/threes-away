/*
 * Pure game/betting logic for the Threes Away tracker.
 * Loaded by index.html in the browser and by test.js under node.
 */
(function (global) {
  'use strict';

  // players: [{id, name}], rounds: [{winner: id, loser: id}], stake: number
  // Returns {id: {wins, losses, net}} for every player.
  function computeTotals(players, rounds, stake) {
    const totals = {};
    for (const p of players) totals[p.id] = { wins: 0, losses: 0, net: 0 };
    for (const r of rounds) {
      if (!(r.winner in totals) || !(r.loser in totals) || r.winner === r.loser) continue;
      totals[r.winner].wins += 1;
      totals[r.winner].net += stake;
      totals[r.loser].losses += 1;
      totals[r.loser].net -= stake;
    }
    return totals;
  }

  // Nets the round-by-round debts between each pair of players.
  // Returns [{from: id, to: id, amount}] with amount > 0.
  function computeSettlements(rounds, stake) {
    const pair = new Map(); // "lowId|highId" -> amount highId owes lowId (may be negative)
    for (const r of rounds) {
      if (r.winner === r.loser) continue;
      const low = Math.min(r.winner, r.loser);
      const high = Math.max(r.winner, r.loser);
      const key = low + '|' + high;
      const owedToLow = r.winner === low ? stake : -stake;
      pair.set(key, (pair.get(key) || 0) + owedToLow);
    }
    const out = [];
    for (const [key, amount] of pair) {
      if (amount === 0) continue;
      const [low, high] = key.split('|').map(Number);
      if (amount > 0) out.push({ from: high, to: low, amount });
      else out.push({ from: low, to: high, amount: -amount });
    }
    out.sort((a, b) => b.amount - a.amount || a.from - b.from);
    return out;
  }

  function validateRound(winner, loser) {
    if (winner == null || loser == null) return 'Pick both a winner and a loser.';
    if (winner === loser) return 'Winner and loser must be different players.';
    return null;
  }

  const api = { computeTotals, computeSettlements, validateRound };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.ThreesLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
