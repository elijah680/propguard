# PropGuard

Would your trading survive a prop firm challenge? PropGuard replays a trade history against daily loss, maximum loss and profit target rules, then estimates pass odds with a Monte Carlo simulation.

**Live demo:** add your GitHub Pages link here

## Features
- CSV import (`date` plus `pnl` or `profit`), processed entirely in the browser
- Static or trailing loss floor
- Win rate, profit factor, expectancy, drawdown
- Seeded, reproducible simulation

## Run it
    python -m http.server   # then open http://localhost:8000
    npm test                # Node 20+

## Design decisions
- `engine.js` is pure functions, separate from the UI, so it is easy to test.
- The simulation resamples whole days, not single trades, to keep losing clusters together.
- No framework or build step: the project is small enough not to need one.

## Limitations
- Uses closed trades only, so floating (open position) drawdown is not caught.
- Trades are ordered by date; same-day trades keep their file order.
- Commission and swap must already be included in the profit figure.
- Simulated odds assume future days resemble past ones. Firm rules vary.

The sample trades are made up.
