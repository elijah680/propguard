// Pure risk logic: no DOM, so it runs in the browser and in Node tests.
export function parseCSV(text) {
  const [head, ...rows] = text.trim().split(/\r?\n/);
  const cols = head.toLowerCase().split(',').map(s => s.trim());
  const d = cols.indexOf('date');
  const p = cols.findIndex(c => c === 'pnl' || c === 'profit');
  if (d < 0 || p < 0) throw new Error('CSV needs a "date" column and a "pnl" or "profit" column.');
  return rows.map((row, i) => {
    if (!row.trim()) return null;
    const cells = row.split(',').map(s => s.trim());
    const date = (cells[d] || '').replace(/\./g, '-').slice(0, 10);
    const pnl = cells[p] ? Number(cells[p]) : NaN;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(pnl))
      throw new Error(`Line ${i + 2}: use a YYYY-MM-DD date and a plain number.`);
    return { date, pnl };
  }).filter(Boolean).sort((a, b) => a.date.localeCompare(b.date));
}

export function stats(trades) {
  let won = 0, lost = 0, wins = 0, equity = 0, peak = 0, maxDrawdown = 0;
  for (const { pnl } of trades) {
    if (pnl > 0) { won += pnl; wins++; } else lost -= pnl;
    equity += pnl;
    peak = Math.max(peak, equity);
    maxDrawdown = Math.max(maxDrawdown, peak - equity);
  }
  const n = trades.length;
  return {
    count: n, net: equity, maxDrawdown,
    winRate: n ? wins / n : 0,
    expectancy: n ? equity / n : 0,
    profitFactor: lost ? won / lost : won ? Infinity : 0,
  };
}

// Replays trades in order and stops at the first rule that is hit.
export function evaluate(trades, { size, dailyPct, maxPct, targetPct, trailing = false }) {
  let balance = size, peak = size, day = null, dayStart = size;
  const curve = [size], floors = [size * (1 - maxPct / 100)];
  const end = (status, reason, date) => ({ status, reason, date, curve, floors });
  for (const { date, pnl } of trades) {
    if (date !== day) { day = date; dayStart = balance; }
    balance += pnl;
    const floor = (trailing ? peak : size) - size * maxPct / 100;
    curve.push(balance);
    floors.push(floor);
    if (balance <= dayStart - size * dailyPct / 100) return end('failed', 'daily loss limit', date);
    if (balance <= floor) return end('failed', 'maximum loss limit', date);
    peak = Math.max(peak, balance);
    if (balance >= size * (1 + targetPct / 100)) return end('passed', 'profit target', date);
  }
  return end('open', 'no limit or target reached', day);
}

// Small seeded random generator so results are reproducible.
function mulberry32(a) {
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Monte Carlo bootstrap: resamples whole days, which keeps losing clusters together.
export function simulate(trades, rules, { runs = 2000, maxDays = 60, seed = 1 } = {}) {
  const byDay = new Map();
  for (const { date, pnl } of trades) byDay.set(date, [...(byDay.get(date) || []), pnl]);
  const days = [...byDay.values()];
  if (!days.length) return { passed: 0, failed: 0, open: 1 };
  const random = mulberry32(seed);
  const tally = { passed: 0, failed: 0, open: 0 };
  for (let r = 0; r < runs; r++) {
    const path = [];
    for (let d = 0; d < maxDays; d++)
      for (const pnl of days[Math.floor(random() * days.length)]) path.push({ date: d, pnl });
    tally[evaluate(path, rules).status]++;
  }
  return { passed: tally.passed / runs, failed: tally.failed / runs, open: tally.open / runs };
}
