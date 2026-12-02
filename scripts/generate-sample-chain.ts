/**
 * Generates sample-option-chain.csv from the engine's own Black–Scholes pricer
 * so every row is arbitrage-consistent and every IV is solvable.
 *
 *   bun scripts/generate-sample-chain.ts
 *
 * Form values to use when uploading the file:
 *   symbol NIFTY · spot 24000 · lot size 75 · snapshot 2026-12-01 09:20 IST · expiry 2026-12-29
 */
import { writeFileSync } from "node:fs";
import { blackScholesPrice, timeToExpiryYears } from "../packages/engine/src/index";

const SPOT = 24000;
const RATE = 0.065;
const SNAPSHOT = "2026-12-01T09:20:00+05:30";
const EXPIRY = "2026-12-29";
const T = timeToExpiryYears(SNAPSHOT, EXPIRY);

const tick = (value: number) => Math.max(0.05, Math.round(value * 20) / 20);
/** Index-style skew: puts below spot carry higher IV than calls above it. */
const smile = (strike: number) => {
  const m = Math.log(strike / SPOT);
  return 0.13 - 0.35 * m + 2.5 * m * m;
};

const lines = ["symbol,expiry,strike,type,ltp,bid,ask,oi"];
for (let strike = 23500; strike <= 24500; strike += 50) {
  for (const type of ["CE", "PE"] as const) {
    const fair = blackScholesPrice({
      spot: SPOT,
      strike,
      timeToExpiry: T,
      rate: RATE,
      volatility: smile(strike),
      type,
    });
    const ltp = tick(fair);
    const half = Math.max(0.05, tick(ltp * 0.004));
    const bid = tick(ltp - half);
    const ask = tick(ltp + half);
    const distance = Math.abs(strike - SPOT) / 50;
    const oi = Math.round(90000 / (1 + distance * 0.6) / 75) * 75;
    lines.push(
      `NIFTY,${EXPIRY},${strike},${type},${ltp.toFixed(2)},${bid.toFixed(2)},${ask.toFixed(2)},${oi}`,
    );
  }
}

const csv = `${lines.join("\n")}\n`;
for (const path of [
  "sample-option-chain.csv",
  "apps/web/public/sample-option-chain.csv",
  "apps/api/seed/sample-option-chain.csv",
]) {
  writeFileSync(path, csv);
}
console.log(`Wrote ${lines.length - 1} rows, T = ${(T * 365).toFixed(4)} days`);
