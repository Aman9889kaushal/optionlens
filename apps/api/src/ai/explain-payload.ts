import type { ExplainRequest } from "./explain-service.interface";

type Amount = number | "Unlimited";

export interface ExplainLeg {
  action: "BUY" | "SELL";
  type: "CE" | "PE";
  strike: number;
  lots: number;
  premium: number;
  ivPercent: number | null;
  delta: number | null;
  theta: number | null;
  vega: number | null;
}

export interface ExplainPayload {
  symbol?: string;
  spot: number;
  lotSize: number;
  expiry: string;
  daysToExpiry: number;
  legs: ExplainLeg[];
  maxProfit: Amount;
  maxLoss: Amount;
  breakevens: number[];
  netGreeks: { delta: number; gamma: number; theta: number; vega: number };
}

const round = (value: number, dp = 2): number => Number(value.toFixed(dp));

function amount(value: unknown): Amount {
  if (value === "Unlimited" || value === null) return "Unlimited";
  if (typeof value === "number") return Number.isFinite(value) ? round(value) : "Unlimited";
  throw new Error('maxProfit / maxLoss must be a number or "Unlimited"');
}

/**
 * Builds the only data the explainer may see: rounded to 2 dp so the model can
 * quote values verbatim, without the 120-point chart curves.
 */
export function buildExplainPayload(request: ExplainRequest): ExplainPayload {
  const input = request.input as {
    symbol?: string;
    spot: number;
    lotSize: number;
    expiry: string;
  };
  const result = request.result as {
    timeToExpiryYears: number;
    legs: Array<{
      leg: { action: "BUY" | "SELL"; type: "CE" | "PE"; strike: number; lots: number; ltp: number };
      iv: number | null;
      greeks: { delta: number; theta: number; vega: number } | null;
    }>;
    netGreeks: { delta: number; gamma: number; theta: number; vega: number };
    payoff: { maxProfit: unknown; maxLoss: unknown; breakevens: number[] };
  };

  return {
    ...(input.symbol ? { symbol: input.symbol } : {}),
    spot: input.spot,
    lotSize: input.lotSize,
    expiry: input.expiry,
    daysToExpiry: round(result.timeToExpiryYears * 365),
    legs: result.legs.map(({ leg, iv, greeks }) => ({
      action: leg.action,
      type: leg.type,
      strike: leg.strike,
      lots: leg.lots,
      premium: leg.ltp,
      ivPercent: iv === null ? null : round(iv * 100),
      delta: greeks ? round(greeks.delta) : null,
      theta: greeks ? round(greeks.theta) : null,
      vega: greeks ? round(greeks.vega) : null,
    })),
    maxProfit: amount(result.payoff.maxProfit),
    maxLoss: amount(result.payoff.maxLoss),
    breakevens: result.payoff.breakevens.map((b) => round(b)),
    netGreeks: {
      delta: round(result.netGreeks.delta),
      gamma: round(result.netGreeks.gamma, 4),
      theta: round(result.netGreeks.theta),
      vega: round(result.netGreeks.vega),
    },
  };
}

/** Every numeric value in the payload, plus tolerated small counting words. */
function allowedNumbers(payload: ExplainPayload): Set<number> {
  const allowed = new Set<number>([0, 1, 2, 3, 4]);
  const visit = (value: unknown): void => {
    if (typeof value === "number") {
      allowed.add(round(value));
      allowed.add(round(Math.abs(value)));
      allowed.add(Math.round(Math.abs(value)));
    } else if (Array.isArray(value)) value.forEach(visit);
    else if (value && typeof value === "object") Object.values(value).forEach(visit);
  };
  visit(payload);
  // A date like 2026-12-31 is allowed as its parts.
  payload.expiry.split("-").forEach((part) => allowed.add(Number(part)));
  return allowed;
}

/**
 * Returns the numbers in `text` that do not appear in the payload. Used to
 * reject model output that invents figures. Thousands separators are ignored.
 */
export function inventedNumbers(text: string, payload: ExplainPayload): number[] {
  const allowed = allowedNumbers(payload);
  const found = text.replace(/(\d),(?=\d{2,3}\b)/g, "$1").match(/\d+(\.\d+)?/g) ?? [];
  return found.map(Number).filter((n) => !allowed.has(round(n)) && !allowed.has(Math.round(n)));
}
