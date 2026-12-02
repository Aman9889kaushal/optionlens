// VERBATIM copy of the AI-written code supplied on pages 4-5 of the assignment.
// Do not change this file: it is the review subject, not production code.
type Fill = {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  lots: number;
  price: number;
  time: string;
};
type Position = { symbol: string; qty: number; avgPrice: number; realised: number };
const LOT_SIZE = 75;
const BROKERAGE_PER_ORDER = 20;
const STT_RATE = 0.001;

export function buildPositions(fills: Fill[]): Map<string, Position> {
  const positions = new Map<string, Position>();
  for (const f of fills) {
    const qty = f.lots * LOT_SIZE;
    const signed = f.side === "BUY" ? qty : -qty;
    const pos = positions.get(f.symbol) ?? { symbol: f.symbol, qty: 0, avgPrice: 0, realised: 0 };
    if (pos.qty === 0 || Math.sign(pos.qty) === Math.sign(signed)) {
      pos.avgPrice = (pos.avgPrice + f.price) / 2;
      pos.qty += signed;
    } else {
      const closing = Math.min(Math.abs(signed), Math.abs(pos.qty));
      pos.realised += (f.price - pos.avgPrice) * closing;
      pos.qty += signed;
    }
    positions.set(f.symbol, pos);
  }
  return positions;
}

export function dayPnl(fills: Fill[], ltp: Record<string, number>) {
  const positions = buildPositions(fills);
  let realised = 0;
  let unrealised = 0;
  let charges = 0;
  for (const p of positions.values()) {
    realised += p.realised;
    unrealised += (ltp[p.symbol] - p.avgPrice) * p.qty;
  }
  for (const f of fills) {
    const turnover = f.price * f.lots;
    charges += BROKERAGE_PER_ORDER;
    charges += turnover * STT_RATE;
  }
  const total = realised + unrealised - charges;
  return {
    realised: Math.round(realised),
    unrealised: Math.round(unrealised),
    charges: Math.round(charges),
    total: Math.round(total),
  };
}
