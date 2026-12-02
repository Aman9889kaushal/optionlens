import { d1d2, normalCdf, normalPdf } from "./math";
import type { BlackScholesParams, Greeks } from "./types";

const DAYS_PER_YEAR = 365;
const IV_POINTS_PER_UNIT = 100; // 1 IV point = 1 percentage point = 0.01

/**
 * Per-unit European Greeks. Theta is per calendar day, vega per 1 IV point.
 * Gamma is the same for calls and puts; put delta is N(d1) - 1.
 */
export function optionGreeks(params: BlackScholesParams): Greeks {
  const { spot, strike, timeToExpiry: t, rate, volatility: sigma, type } = params;

  if (t <= 0 || sigma <= 0) {
    return { delta: 0, gamma: 0, theta: 0, vega: 0 };
  }

  const { d1, d2 } = d1d2(params);
  const pdf = normalPdf(d1);
  const sqrtT = Math.sqrt(t);
  const discountedStrike = strike * Math.exp(-rate * t);

  const delta = type === "CE" ? normalCdf(d1) : normalCdf(d1) - 1;
  const gamma = pdf / (spot * sigma * sqrtT);
  const thetaCommon = -(spot * pdf * sigma) / (2 * sqrtT);
  const thetaYear =
    type === "CE"
      ? thetaCommon - rate * discountedStrike * normalCdf(d2)
      : thetaCommon + rate * discountedStrike * normalCdf(-d2);
  const vega = (spot * pdf * sqrtT) / IV_POINTS_PER_UNIT;

  return {
    delta,
    gamma,
    theta: thetaYear / DAYS_PER_YEAR,
    vega,
  };
}
