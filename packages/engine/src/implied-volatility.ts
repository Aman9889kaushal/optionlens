import { blackScholesPrice } from "./black-scholes";
import type { BlackScholesParams } from "./types";

const TOLERANCE = 1e-9;
const MAX_ITERATIONS = 100;
const MAX_VOLATILITY = 5;

type PricingInputs = Omit<BlackScholesParams, "volatility">;

/**
 * Bisection solver for implied volatility. Returns null when the market price is
 * outside the no-arbitrage band or when no bracket can be established. The caller
 * marks the leg instead of crashing.
 */
export function solveImpliedVolatility(marketPrice: number, inputs: PricingInputs): number | null {
  const { spot, strike, timeToExpiry: t, rate, type } = inputs;
  if (t <= 0 || spot <= 0 || strike <= 0 || !Number.isFinite(marketPrice)) return null;

  const discountedStrike = strike * Math.exp(-rate * t);
  const lowerBound =
    type === "CE" ? Math.max(0, spot - discountedStrike) : Math.max(0, discountedStrike - spot);
  const upperBound = type === "CE" ? spot : discountedStrike;

  if (marketPrice < lowerBound - TOLERANCE || marketPrice > upperBound + TOLERANCE) {
    return null;
  }

  let low = 0;
  let high = MAX_VOLATILITY;
  for (let i = 0; i < MAX_ITERATIONS; i += 1) {
    const mid = (low + high) / 2;
    const price = blackScholesPrice({ ...inputs, volatility: mid });
    if (Math.abs(price - marketPrice) < 1e-8) return mid;
    if (price < marketPrice) low = mid;
    else high = mid;
  }
  return null;
}
