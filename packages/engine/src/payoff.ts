import type { OptionLeg, PayoffPoint, PayoffSummary } from "./types";

const EPS = 1e-7;

function signedQuantity(leg: OptionLeg, lotSize: number): number {
  return (leg.action === "BUY" ? 1 : -1) * leg.lots * lotSize;
}

function intrinsic(leg: OptionLeg, spot: number): number {
  return leg.type === "CE" ? Math.max(0, spot - leg.strike) : Math.max(0, leg.strike - spot);
}

/** P&L in rupees for one leg at expiry, including the premium paid or received. */
export function legPayoff(leg: OptionLeg, spot: number, lotSize: number): number {
  return signedQuantity(leg, lotSize) * (intrinsic(leg, spot) - leg.ltp);
}

/** P&L of the whole strategy at expiry. */
export function strategyPayoff(legs: OptionLeg[], spot: number, lotSize: number): number {
  return legs.reduce((sum, leg) => sum + legPayoff(leg, spot, lotSize), 0);
}

function payoffSlope(legs: OptionLeg[], spot: number, lotSize: number): number {
  return legs.reduce((sum, leg) => {
    const direction = leg.type === "CE" ? (spot > leg.strike ? 1 : 0) : spot < leg.strike ? -1 : 0;
    return sum + signedQuantity(leg, lotSize) * direction;
  }, 0);
}

/**
 * Exact expiry payoff facts. Payoff is piecewise linear with breakpoints at the
 * strikes and at spot 0, so extrema and breakevens are solved, not sampled.
 */
export function computePayoffSummary(legs: OptionLeg[], lotSize: number): PayoffSummary {
  const strikes = [...new Set(legs.map((leg) => leg.strike))].sort((a, b) => a - b);
  // A probe beyond the highest strike lets the solver find breakevens on the
  // final unbounded segment (for example the upper root of a short straddle).
  const upperProbe = (strikes.at(-1) ?? 0) + 1;
  const points = [0, ...strikes, upperProbe];
  const values = points.map((spot) => strategyPayoff(legs, spot, lotSize));

  const upperSlope = legs.reduce((sum, leg) => {
    return sum + (leg.type === "CE" ? signedQuantity(leg, lotSize) : 0);
  }, 0);

  const finiteMax = Math.max(...values);
  const finiteMin = Math.min(...values);
  const maxProfit = upperSlope > EPS ? Number.POSITIVE_INFINITY : finiteMax;
  const maxLoss = upperSlope < -EPS ? Number.NEGATIVE_INFINITY : finiteMin;

  const breakevens = new Set<number>();
  points.forEach((spot, index) => {
    if (Math.abs(values[index] ?? 0) < EPS) breakevens.add(spot);
  });

  for (let i = 0; i < points.length - 1; i += 1) {
    const left = points[i] ?? 0;
    const right = points[i + 1] ?? 0;
    const leftValue = values[i] ?? 0;
    const slope = payoffSlope(legs, (left + right) / 2, lotSize);
    if (Math.abs(slope) < EPS) continue;
    const root = left - leftValue / slope;
    if (root > left + EPS && root < right - EPS) breakevens.add(root);
  }

  // The segment beyond the highest strike is unbounded, so its root may lie
  // past the probe used above.
  const lastStrike = strikes.at(-1);
  if (lastStrike !== undefined) {
    const slope = payoffSlope(legs, lastStrike + 1, lotSize);
    if (Math.abs(slope) > EPS) {
      const root = lastStrike - strategyPayoff(legs, lastStrike, lotSize) / slope;
      if (root > lastStrike + EPS) breakevens.add(root);
    }
  }

  return {
    maxProfit,
    maxLoss,
    breakevens: [...breakevens].sort((a, b) => a - b),
  };
}

/**
 * Spot prices used for BOTH chart curves. The range covers spot, every strike
 * and every breakeven with padding, and the grid always contains the strikes
 * and breakevens themselves so the plotted kinks and zero crossings are exact
 * rather than smoothed between two sample points.
 */
export function buildSpotGrid(
  spot: number,
  strikes: number[],
  breakevens: number[],
  steps = 120,
): number[] {
  const anchors = [spot, ...strikes, ...breakevens].filter((v) => Number.isFinite(v));
  const low = Math.min(...anchors);
  const high = Math.max(...anchors);
  const pad = Math.max((high - low) * 0.5, spot * 0.03);
  const min = Math.max(0, low - pad);
  const max = high + pad;

  const grid = new Set<number>();
  for (let i = 0; i <= steps; i += 1) grid.add(min + ((max - min) * i) / steps);
  for (const anchor of anchors) if (anchor >= min && anchor <= max) grid.add(anchor);
  return [...grid].sort((a, b) => a - b);
}

/** Expiry payoff evaluated on a given spot grid, for charting. */
export function buildExpiryCurve(
  legs: OptionLeg[],
  lotSize: number,
  spots: number[],
): PayoffPoint[] {
  return spots.map((spot) => ({ spot, pnl: strategyPayoff(legs, spot, lotSize) }));
}
