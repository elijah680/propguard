import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCSV, stats, evaluate, simulate } from '../engine.js';

const rules = { size: 10000, dailyPct: 5, maxPct: 10, targetPct: 8 };
const days = (...pnls) => pnls.map((pnl, i) => ({ date: `2026-01-0${i + 1}`, pnl }));

test('parses MT5-style dates and sorts them', () => {
  assert.deepEqual(parseCSV('Date,Profit\n2026.01.06,5\n2026.01.05,-3'),
    [{ date: '2026-01-05', pnl: -3 }, { date: '2026-01-06', pnl: 5 }]);
});
test('reports the bad line', () => {
  assert.throws(() => parseCSV('date,pnl\n2026-01-05,abc'), /Line 2/);
});
test('computes drawdown and win rate', () => {
  const s = stats(days(100, -50, -60, 200));
  assert.equal(s.net, 190);
  assert.equal(s.maxDrawdown, 110);
  assert.equal(s.winRate, 0.5);
});
test('daily limit counts losses within one day', () => {
  const sameDay = [-300, -200].map(pnl => ({ date: '2026-01-01', pnl }));
  assert.equal(evaluate(sameDay, rules).reason, 'daily loss limit');
});
test('maximum loss accumulates across days', () => {
  assert.equal(evaluate(days(-400, -400, -300), rules).reason, 'maximum loss limit');
});
test('passes at the target', () => {
  assert.equal(evaluate(days(500, 300), rules).status, 'passed');
});
test('trailing floor follows the peak', () => {
  const t = days(600, -450, -450, -150);
  assert.equal(evaluate(t, rules).status, 'open');
  assert.equal(evaluate(t, { ...rules, trailing: true }).status, 'failed');
});
test('simulation is reproducible', () => {
  const t = days(100, -80, 150);
  assert.deepEqual(simulate(t, rules), simulate(t, rules));
  assert.equal(simulate(days(100), rules).passed, 1);
});
