import type { EngineResult } from "./types";

/** JSON cannot carry Infinity (JSON.stringify turns it into null), so unbounded values cross the wire as "Unlimited". */
export type WireAmount = number | "Unlimited";

export interface WirePayoffSummary {
  maxProfit: WireAmount;
  maxLoss: WireAmount;
  breakevens: number[];
}

export type WireEngineResult = Omit<EngineResult, "payoff"> & { payoff: WirePayoffSummary };

export function toWireAmount(value: number): WireAmount {
  return Number.isFinite(value) ? value : "Unlimited";
}

/** Converts an engine result into a JSON-safe shape for HTTP, MongoDB and the LLM. */
export function toWireResult(result: EngineResult): WireEngineResult {
  return {
    ...result,
    payoff: {
      maxProfit: toWireAmount(result.payoff.maxProfit),
      maxLoss: toWireAmount(result.payoff.maxLoss),
      breakevens: result.payoff.breakevens,
    },
  };
}
