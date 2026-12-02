import type { PayoffPoint, WireAmount } from "@optionlens/engine";

export interface ChainSummary {
  id: string;
  symbol: string;
  expiry: string;
  snapshotTime: string;
  spot: number;
  lotSize: number;
  fileName: string;
  createdAt: string;
}

export interface ChainRow {
  symbol: string;
  expiry: string;
  strike: number;
  type: "CE" | "PE";
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
}

export interface ChainDetail extends ChainSummary {
  rows: ChainRow[];
}

export interface StrategyLeg {
  id: string;
  symbol?: string;
  strike: number;
  type: "CE" | "PE";
  action: "BUY" | "SELL";
  lots: number;
  ltp: number;
}

export interface Strategy {
  id: string;
  name: string;
  symbol: string;
  spot: number;
  lotSize: number;
  snapshotId: string | null;
  snapshotTime: string;
  expiry: string;
  legs: StrategyLeg[];
  createdAt: string;
}

/** Unsaved builder state handed to the results page via sessionStorage. */
export interface StrategyDraft {
  name: string;
  symbol: string;
  spot: number;
  lotSize: number;
  snapshotId: string;
  snapshotTime: string;
  expiry: string;
  legs: StrategyLeg[];
}

export const DRAFT_KEY = "optionlens_draft";

export interface Greeks {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface AnalysisResult {
  timeToExpiryYears: number;
  legs: Array<{
    leg: StrategyLeg;
    quantity: number;
    iv: number | null;
    flag: string | null;
    greeks: Greeks | null;
  }>;
  netGreeks: Greeks;
  payoff: { maxProfit: WireAmount; maxLoss: WireAmount; breakevens: number[] };
  expiryCurve: PayoffPoint[];
  todayCurve: PayoffPoint[];
}
