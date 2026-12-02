import type { BlackScholesParams } from "./types";
import { d1d2, normalCdf } from "./math";

/**
 * European Black-Scholes price with a continuous risk-free rate and no dividends.
 * At expiry the price collapses to intrinsic value.
 */
export function blackScholesPrice(params: BlackScholesParams): number {
  const { spot, strike, timeToExpiry: t, rate, volatility: sigma, type } = params;

  if (t <= 0) {
    return type === "CE" ? Math.max(0, spot - strike) : Math.max(0, strike - spot);
  }
  if (sigma <= 0) {
    const discountedStrike = strike * Math.exp(-rate * t);
    return type === "CE"
      ? Math.max(0, spot - discountedStrike)
      : Math.max(0, discountedStrike - spot);
  }

  const { d1, d2 } = d1d2(params);
  const discountedStrike = strike * Math.exp(-rate * t);
  return type === "CE"
    ? spot * normalCdf(d1) - discountedStrike * normalCdf(d2)
    : discountedStrike * normalCdf(-d2) - spot * normalCdf(-d1);
}
