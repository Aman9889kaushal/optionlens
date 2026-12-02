import { EngineInputError } from "./errors";
import type { OptionLeg, OptionType, TradeAction } from "./types";

export type PresetName = "long-straddle" | "bull-call-spread" | "iron-condor";
export const PRESET_NAMES: PresetName[] = ["long-straddle", "bull-call-spread", "iron-condor"];

interface PresetLegTemplate {
  type: OptionType;
  action: TradeAction;
  /** Offset from the ATM strike in units of (chain strike step × width). */
  steps: number;
}

/**
 * Offsets are expressed in chain strike steps, not rupees, so the same preset
 * works for NIFTY (50-point strikes) and BANKNIFTY (100-point strikes).
 */
export const PRESET_TEMPLATES: Record<PresetName, PresetLegTemplate[]> = {
  "long-straddle": [
    { type: "CE", action: "BUY", steps: 0 },
    { type: "PE", action: "BUY", steps: 0 },
  ],
  "bull-call-spread": [
    { type: "CE", action: "BUY", steps: 0 },
    { type: "CE", action: "SELL", steps: 1 },
  ],
  "iron-condor": [
    { type: "PE", action: "BUY", steps: -2 },
    { type: "PE", action: "SELL", steps: -1 },
    { type: "CE", action: "SELL", steps: 1 },
    { type: "CE", action: "BUY", steps: 2 },
  ],
};

/** Widths tried in order: prefer wings two steps apart, fall back to one. */
const WIDTHS = [2, 1];

/** ATM = listed strike nearest to spot; step = smallest gap between listed strikes. */
export function presetAnchor(strikes: number[], spot: number): { atm: number; step: number } {
  const sorted = [...new Set(strikes)].filter((s) => s > 0).sort((a, b) => a - b);
  if (sorted.length === 0) throw new EngineInputError("The chain has no strikes");

  let step = Number.POSITIVE_INFINITY;
  for (let i = 1; i < sorted.length; i += 1) {
    step = Math.min(step, (sorted[i] as number) - (sorted[i - 1] as number));
  }
  const atm = sorted.reduce((best, strike) =>
    Math.abs(strike - spot) < Math.abs(best - spot) ? strike : best,
  );
  return { atm, step: Number.isFinite(step) ? step : 0 };
}

/**
 * Builds a preset from real chain quotes. `quote` returns the LTP for a listed
 * strike/type or undefined when the chain has no such row. Missing prices are
 * never invented: if no width fits inside the chain, it throws.
 */
export function buildPresetLegs(
  preset: PresetName,
  spot: number,
  strikes: number[],
  quote: (strike: number, type: OptionType) => number | undefined,
  lots = 1,
  symbolPrefix = "OPTION",
): OptionLeg[] {
  const { atm, step } = presetAnchor(strikes, spot);
  const templates = PRESET_TEMPLATES[preset];
  if (step <= 0 && templates.some((t) => t.steps !== 0)) {
    throw new EngineInputError(`A ${preset} needs at least two different strikes in the chain`);
  }

  for (const width of WIDTHS) {
    const candidate = templates.map((template) => {
      const strike = atm + template.steps * step * width;
      return { template, strike, ltp: quote(strike, template.type) };
    });
    if (candidate.every((c) => c.ltp !== undefined && Number.isFinite(c.ltp))) {
      return candidate.map(({ template, strike, ltp }, index) => ({
        id: `${preset}-${index}`,
        symbol: `${symbolPrefix} ${strike} ${template.type}`,
        strike,
        type: template.type,
        action: template.action,
        lots,
        ltp: ltp as number,
      }));
    }
  }

  throw new EngineInputError(
    `The chain does not list every strike needed for a ${preset} around ATM ${atm}`,
  );
}
