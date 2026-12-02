export type OptionType = "CE" | "PE";
export type TradeAction = "BUY" | "SELL";

export interface OptionLeg {
  id: string;
  symbol: string;
  strike: number;
  type: OptionType;
  action: TradeAction;
  lots: number;
  ltp: number;
}

export interface StrategyInput {
  spot: number;
  lotSize: number;
  snapshotTime: string;
  expiry: string;
  legs: OptionLeg[];
}

export interface Greeks {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface PayoffPoint {
  spot: number;
  pnl: number;
}

export interface PayoffSummary {
  maxProfit: number;
  maxLoss: number;
  breakevens: number[];
}

export interface LegResult {
  leg: OptionLeg;
  quantity: number;
  iv: number | null;
  flag: string | null;
  greeks: Greeks | null;
}

export interface EngineResult {
  timeToExpiryYears: number;
  legs: LegResult[];
  netGreeks: Greeks;
  payoff: PayoffSummary;
  expiryCurve: PayoffPoint[];
  todayCurve: PayoffPoint[];
}

export interface BlackScholesParams {
  spot: number;
  strike: number;
  timeToExpiry: number;
  rate: number;
  volatility: number;
  type: OptionType;
}
