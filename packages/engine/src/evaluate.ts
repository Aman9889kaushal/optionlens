import { blackScholesPrice } from "./black-scholes";
import { EngineInputError } from "./errors";
import { optionGreeks } from "./greeks";
import { solveImpliedVolatility } from "./implied-volatility";
import { buildExpiryCurve, buildSpotGrid, computePayoffSummary } from "./payoff";
import { timeToExpiryYears } from "./time";
import type { EngineResult, Greeks, LegResult, PayoffPoint, StrategyInput } from "./types";

const EMPTY_GREEKS: Greeks = { delta: 0, gamma: 0, theta: 0, vega: 0 };

function validate(input: StrategyInput): void {
  if (!Number.isInteger(input.lotSize) || input.lotSize <= 0) {
    throw new EngineInputError("lotSize must be a positive integer");
  }
  if (!(input.spot > 0)) throw new EngineInputError("spot must be positive");
  if (input.legs.length < 1 || input.legs.length > 4) {
    throw new EngineInputError("A strategy must have between 1 and 4 legs");
  }
  input.legs.forEach((leg, index) => {
    const label = `Leg ${index + 1}`;
    if (!(leg.strike > 0)) throw new EngineInputError(`${label} has an invalid strike`);
    if (!Number.isInteger(leg.lots) || leg.lots <= 0) {
      throw new EngineInputError(`${label} must have a positive integer number of lots`);
    }
    if (!(leg.ltp >= 0)) throw new EngineInputError(`${label} has a negative or missing price`);
  });
}

function direction(action: "BUY" | "SELL"): 1 | -1 {
  return action === "BUY" ? 1 : -1;
}

/**
 * The theoretical mark-to-market curve using each leg's solved IV, on the same
 * spot grid as the expiry curve. A leg whose IV could not be solved contributes
 * zero (valued at its entry premium) and is flagged in the legs table.
 */
export function buildTodayCurve(
  legs: LegResult[],
  spots: number[],
  expiryYears: number,
  rate: number,
): PayoffPoint[] {
  return spots.map((scenarioSpot) => {
    let pnl = 0;
    for (const result of legs) {
      if (result.iv === null) continue;
      const leg = result.leg;
      const value = blackScholesPrice({
        spot: scenarioSpot,
        strike: leg.strike,
        timeToExpiry: expiryYears,
        rate,
        volatility: result.iv,
        type: leg.type,
      });
      pnl += result.quantity * direction(leg.action) * (value - leg.ltp);
    }
    return { spot: scenarioSpot, pnl };
  });
}

/**
 * Full strategy evaluation. Pure: no IO, no framework and no database access.
 */
export function evaluateStrategy(input: StrategyInput, rate = 0.065): EngineResult {
  validate(input);
  const expiryYears = timeToExpiryYears(input.snapshotTime, input.expiry);
  const netGreeks: Greeks = { ...EMPTY_GREEKS };
  const legResults: LegResult[] = [];

  for (const leg of input.legs) {
    const pricing = {
      spot: input.spot,
      strike: leg.strike,
      timeToExpiry: expiryYears,
      rate,
      type: leg.type,
    };
    const iv = solveImpliedVolatility(leg.ltp, pricing);
    const quantity = leg.lots * input.lotSize;
    const result: LegResult = {
      leg,
      quantity,
      iv,
      flag:
        iv === null
          ? "IV could not be solved: premium is outside the Black-Scholes no-arbitrage band (e.g. below intrinsic value) or the solver did not converge"
          : null,
      greeks: null,
    };

    if (iv !== null) {
      const unit = optionGreeks({ ...pricing, volatility: iv });
      const scale = direction(leg.action) * quantity;
      result.greeks = {
        delta: unit.delta * scale,
        gamma: unit.gamma * scale,
        theta: unit.theta * scale,
        vega: unit.vega * scale,
      };
      netGreeks.delta += result.greeks.delta;
      netGreeks.gamma += result.greeks.gamma;
      netGreeks.theta += result.greeks.theta;
      netGreeks.vega += result.greeks.vega;
    }

    legResults.push(result);
  }

  const payoff = computePayoffSummary(input.legs, input.lotSize);
  const grid = buildSpotGrid(
    input.spot,
    input.legs.map((leg) => leg.strike),
    payoff.breakevens,
  );

  return {
    timeToExpiryYears: expiryYears,
    legs: legResults,
    netGreeks,
    payoff,
    expiryCurve: buildExpiryCurve(input.legs, input.lotSize, grid),
    todayCurve: buildTodayCurve(legResults, grid, expiryYears, rate),
  };
}
