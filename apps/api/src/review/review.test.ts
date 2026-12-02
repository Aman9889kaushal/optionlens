import { buildPositions, dayPnl } from "./review-fixture";

const fill = (id: string, side: "BUY" | "SELL", lots: number, price: number) => ({
  id,
  symbol: "NIFTY 29DEC 24000 CE",
  side,
  lots,
  price,
  time: "2026-12-01T09:20:15+05:30",
});

describe("review fixture: reversal defect", () => {
  test("demonstrates the stale average price after a full reversal", () => {
    // Buy 1 lot @ 100, then sell 2 lots @ 120: close the long and open a short.
    const fills = [fill("1", "BUY", 1, 100), fill("2", "SELL", 2, 120)];
    const position = buildPositions(fills).get(fills[0]!.symbol);

    expect(position?.qty).toBe(-75);
    // Opening already halves the entry price: (0 + 100) / 2 = 50.
    // The reversal never resets it to the new short entry of 120.
    expect(position?.avgPrice).toBe(50);

    // At LTP 110 the short is in profit by (110 - 120) x -75 = +750.
    // The fixture reports (110 - 50) x -75 = -4500.
    expect(dayPnl(fills, { [fills[0]!.symbol]: 110 }).unrealised).toBe(-4500);

    // The correct unrealised P&L is +750.
    expect((110 - 120) * -75).toBe(750);
  });

  test.failing("would catch the defect: reversal should use the new short entry", () => {
    const fills = [fill("1", "BUY", 1, 100), fill("2", "SELL", 2, 120)];
    const pnl = dayPnl(fills, { [fills[0]!.symbol]: 110 });
    expect(pnl.unrealised).toBe(750);
  });
});

const shortFill = (id: string, side: "BUY" | "SELL", price: number) => ({
  ...fill(id, side, 1, price),
});

describe("review fixture: closing a short books P&L with the wrong sign (most dangerous)", () => {
  test("documents the defect: a losing short is reported as a profit", () => {
    // Sell 1 lot @ 100, buy it back @ 140: the trader LOST (100 - 140) x 75 = -3,000.
    const pnl = dayPnl([shortFill("1", "SELL", 100), shortFill("2", "BUY", 140)], {
      "NIFTY 29DEC 24000 CE": 140,
    });
    // Fixture: (140 - 50) x 75 = +6,750 realised, +6,710 after ₹40 brokerage.
    expect(pnl.realised).toBe(6750);
    expect(pnl.total).toBe(6710);
  });

  // The unit test that would have caught it: states the CORRECT behaviour, so it
  // fails against the supplied code (test.failing passes while the bug exists).
  test.failing("a short sold at 100 and bought back at 140 realises -3,000", () => {
    const pnl = dayPnl([shortFill("1", "SELL", 100), shortFill("2", "BUY", 140)], {
      "NIFTY 29DEC 24000 CE": 140,
    });
    expect(pnl.realised).toBe(-3000);
    expect(pnl.total).toBeLessThan(0);
  });
});
