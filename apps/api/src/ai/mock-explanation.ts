import { buildExplainPayload, type ExplainPayload } from "./explain-payload";
import type { ExplainRequest } from "./explain-service.interface";

const rupees = (value: number | "Unlimited"): string =>
  value === "Unlimited" ? "Unlimited" : `₹${Math.abs(value).toFixed(2)}`;

function describeLeg(leg: ExplainPayload["legs"][number]): string {
  const verb = leg.action === "BUY" ? "buys" : "sells";
  const cash = leg.action === "BUY" ? "paying" : "receiving";
  return `${verb} ${leg.lots} lot(s) of the ${leg.strike} ${leg.type} (${cash} ${leg.premium} per unit)`;
}

function unlimitedSource(payload: ExplainPayload, side: "profit" | "loss"): string {
  const calls = payload.legs.filter(
    (l) => l.type === "CE" && l.action === (side === "loss" ? "SELL" : "BUY"),
  );
  return calls.length > 0
    ? ` because of the ${side === "loss" ? "sold" : "bought"} ${calls.map((c) => `${c.strike} CE`).join(" and ")}, which has no ceiling if the index keeps rising`
    : "";
}

/**
 * Deterministic beginner explanation built only from the supplied payload.
 * Same interface as the LLM provider; used when no API key is configured.
 */
export function buildMockExplanation(request: ExplainRequest): string {
  const p = buildExplainPayload(request);
  const { delta, theta, vega } = p.netGreeks;

  const direction =
    Math.abs(delta) < 1e-9
      ? "The position is close to neutral on direction right now (net delta 0)"
      : delta > 0
        ? `Overall the position gains if the index rises and loses if it falls (net delta ${delta})`
        : `Overall the position gains if the index falls and loses if it rises (net delta ${delta})`;

  const bet = [
    `This strategy ${p.legs.map(describeLeg).join("; ")}.`,
    "A bought option pays premium and needs the index to move past its strike; a sold option collects premium and wants the index to stay on the safe side of its strike.",
    `${direction}.`,
  ].join(" ");

  const breakevens = p.breakevens.length > 0 ? p.breakevens.join(" and ") : "none";
  const risk = [
    `The worst case at expiry is a loss of ${rupees(p.maxLoss)}${p.maxLoss === "Unlimited" ? unlimitedSource(p, "loss") : ""}.`,
    `The best case is a profit of ${rupees(p.maxProfit)}${p.maxProfit === "Unlimited" ? unlimitedSource(p, "profit") : ""}.`,
    `The expiry breakeven ${p.breakevens.length === 1 ? "point is" : "points are"} ${breakevens}.`,
  ].join(" ");

  const time =
    theta < 0
      ? `Each calendar day that passes costs about ${rupees(theta)} if nothing else changes (net theta ${theta})`
      : `Each calendar day that passes adds about ${rupees(theta)} if nothing else changes (net theta ${theta})`;
  const vol =
    vega >= 0
      ? `a 1-point rise in implied volatility adds about ${rupees(vega)} and a fall costs the same (net vega ${vega})`
      : `a 1-point rise in implied volatility costs about ${rupees(vega)} and a fall helps by the same (net vega ${vega})`;

  return [
    bet,
    risk,
    `${time}; ${vol}. These figures are calculated, not a forecast, and nothing here is advice about what to trade.`,
  ].join("\n\n");
}
