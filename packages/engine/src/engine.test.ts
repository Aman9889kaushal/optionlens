import { blackScholesPrice } from "./black-scholes";
import { EngineInputError } from "./errors";
import { normalCdf } from "./math";
import { buildPresetLegs, presetAnchor } from "./presets";
import { toWireResult } from "./wire";
import { evaluateStrategy } from "./evaluate";
import { optionGreeks } from "./greeks";
import { solveImpliedVolatility } from "./implied-volatility";
import { computePayoffSummary, strategyPayoff } from "./payoff";
import { timeToExpiryYears } from "./time";
import type { OptionLeg } from "./types";

const leg = (
  overrides: Partial<OptionLeg> & Pick<OptionLeg, "strike" | "type" | "action" | "ltp">,
): OptionLeg => ({
  id: overrides.strike + overrides.type + overrides.action,
  symbol: `${overrides.strike} ${overrides.type}`,
  lots: 1,
  ...overrides,
});

const baseParams = {
  spot: 100,
  strike: 100,
  timeToExpiry: 1,
  rate: 0.05,
  volatility: 0.2,
  type: "CE" as const,
};

describe("black-scholes and implied volatility", () => {
  test("call and put prices match hand-checked values", () => {
    // d1 = 0.35, d2 = 0.15, N(d1) = 0.63683, N(d2) = 0.55962
    // call = 100(0.63683) - 100e^-0.05(0.55962) = 10.4506
    // put = 100e^-0.05(0.44038) - 100(0.36317) = 5.5735
    expect(blackScholesPrice({ ...baseParams, type: "CE" })).toBeCloseTo(10.4506, 3);
    expect(blackScholesPrice({ ...baseParams, type: "PE" })).toBeCloseTo(5.5735, 3);
  });

  test("zero volatility collapses to discounted intrinsic value", () => {
    const params = { ...baseParams, volatility: 0 };
    // discounted strike = 100e^-0.05 = 95.1229
    expect(blackScholesPrice({ ...params, type: "CE" })).toBeCloseTo(4.8771, 3);
    expect(blackScholesPrice({ ...params, type: "PE" })).toBeCloseTo(0, 6);
  });

  test("solver recovers a known volatility", () => {
    const price = blackScholesPrice({ ...baseParams, type: "CE" });
    const iv = solveImpliedVolatility(price, baseParams);
    expect(iv).not.toBeNull();
    expect(iv ?? 0).toBeCloseTo(0.2, 6);
  });

  test("put-call parity holds for prices from the pricer", () => {
    const params = { spot: 100, strike: 95, timeToExpiry: 0.5, rate: 0.06, volatility: 0.25 };
    const call = blackScholesPrice({ ...params, type: "CE" });
    const put = blackScholesPrice({ ...params, type: "PE" });
    const parity = params.spot - params.strike * Math.exp(-params.rate * params.timeToExpiry);
    expect(call - put).toBeCloseTo(parity, 5);
  });

  test("prices outside the no-arbitrage band cannot produce an IV", () => {
    expect(solveImpliedVolatility(1, { ...baseParams, strike: 90 })).toBeNull();
    expect(solveImpliedVolatility(101, baseParams)).toBeNull();
  });
});

describe("exact expiry payoff", () => {
  test("iron condor max profit, max loss and both breakevens", () => {
    const legs: OptionLeg[] = [
      leg({ strike: 80, type: "PE", action: "BUY", ltp: 1 }),
      leg({ strike: 90, type: "PE", action: "SELL", ltp: 3 }),
      leg({ strike: 110, type: "CE", action: "SELL", ltp: 3 }),
      leg({ strike: 120, type: "CE", action: "BUY", ltp: 1 }),
    ];

    // Net credit = 3 + 3 - 1 - 1 = 4. Width = 10, so worst loss = 10 - 4 = 6.
    // Lower breakeven = 90 - 4 = 86; upper breakeven = 110 + 4 = 114.
    const summary = computePayoffSummary(legs, 1);
    expect(summary.maxProfit).toBeCloseTo(4, 8);
    expect(summary.maxLoss).toBeCloseTo(-6, 8);
    expect(summary.breakevens[0]).toBeCloseTo(86, 6);
    expect(summary.breakevens[1]).toBeCloseTo(114, 6);
    expect(strategyPayoff(legs, 100, 1)).toBeCloseTo(4, 8);
    expect(strategyPayoff(legs, 0, 1)).toBeCloseTo(-6, 8);
  });

  test("short straddle has unlimited loss", () => {
    const legs: OptionLeg[] = [
      leg({ strike: 100, type: "CE", action: "SELL", ltp: 5 }),
      leg({ strike: 100, type: "PE", action: "SELL", ltp: 5 }),
    ];
    const summary = computePayoffSummary(legs, 1);
    expect(summary.maxProfit).toBeCloseTo(10, 8);
    expect(summary.maxLoss).toBe(Number.NEGATIVE_INFINITY);
    expect(summary.breakevens[0]).toBeCloseTo(90, 6);
    expect(summary.breakevens[1]).toBeCloseTo(110, 6);
  });

  test("long call has unlimited profit and multiple lots scale linearly", () => {
    const one = [leg({ strike: 100, type: "CE", action: "BUY", ltp: 5 })];
    expect(computePayoffSummary(one, 1).maxProfit).toBe(Number.POSITIVE_INFINITY);

    const many = [{ ...one[0]!, lots: 2 }];
    expect(strategyPayoff(many, 110, 75)).toBeCloseTo((10 - 5) * 2 * 75, 8);
    expect(strategyPayoff(one, 110, 75)).toBeCloseTo((10 - 5) * 75, 8);
  });
});

describe("time and Greeks", () => {
  test("time to expiry is measured to 15:30 IST in calendar days", () => {
    const years = timeToExpiryYears("2026-12-01T09:00:00+05:30", "2026-12-01");
    expect(years).toBeCloseTo(6.5 / 24 / 365, 10);
    expect(() => timeToExpiryYears("2026-12-01T16:00:00+05:30", "2026-12-01")).toThrow();
    expect(() => timeToExpiryYears("2026-12-02T09:00:00+05:30", "2026-12-01")).toThrow();
    expect(() => timeToExpiryYears("not-a-date", "2026-12-01")).toThrow();
    expect(() => timeToExpiryYears("2026-12-01T09:00:00+05:30", "01-12-2026")).toThrow();
  });

  test("the result is independent of the machine timezone", () => {
    const withIstOffset = timeToExpiryYears("2026-12-01T09:00:00+05:30", "2026-12-01");
    const withUtcOffset = timeToExpiryYears("2026-12-01T03:30:00Z", "2026-12-01");
    expect(withIstOffset).toBeCloseTo(withUtcOffset, 12);
  });

  test("call and put delta signs are correct", () => {
    const call = optionGreeks({ ...baseParams, type: "CE" });
    const put = optionGreeks({ ...baseParams, type: "PE" });
    expect(call.delta).toBeCloseTo(0.63683, 4);
    expect(put.delta).toBeCloseTo(-0.36317, 4);
    expect(call.gamma).toBeCloseTo(put.gamma, 12);
    expect(call.vega).toBeGreaterThan(0);
  });

  test("sold legs carry the opposite sign and lots x lot size scaling", () => {
    const snapshotTime = "2026-12-01T09:00:00+05:30";
    const expiry = "2026-12-31";
    const inputs = {
      spot: 100,
      strike: 100,
      timeToExpiry: timeToExpiryYears(snapshotTime, expiry),
      rate: 0.065,
      volatility: 0.2,
      type: "CE" as const,
    };
    const unit = optionGreeks(inputs);
    expect(unit.delta).toBeGreaterThan(0);

    const priced = blackScholesPrice(inputs);
    const result = evaluateStrategy(
      {
        spot: 100,
        lotSize: 75,
        snapshotTime,
        expiry,
        legs: [
          {
            id: "short-call",
            symbol: "CE 100",
            strike: 100,
            type: "CE",
            action: "SELL",
            lots: 2,
            ltp: priced,
          },
        ],
      },
      0.065,
    );
    const sold = result.legs[0]?.greeks;
    expect(sold).not.toBeNull();
    expect(sold?.delta).toBeCloseTo(-unit.delta * 150, 6);
    expect(sold?.gamma).toBeCloseTo(-unit.gamma * 150, 6);
    expect(result.netGreeks.delta).toBeCloseTo(-unit.delta * 150, 6);
  });
});

describe("input validation and flags", () => {
  test("rejects empty strategies, bad lot sizes and negative premiums", () => {
    const snapshotTime = "2026-12-01T09:00:00+05:30";
    const expiry = "2026-12-31";
    expect(() =>
      evaluateStrategy({ spot: 100, lotSize: 75, snapshotTime, expiry, legs: [] }),
    ).toThrow();
    expect(() =>
      evaluateStrategy({ spot: 100, lotSize: 0, snapshotTime, expiry, legs: [leg(baseLeg())] }),
    ).toThrow();
    expect(() =>
      evaluateStrategy({
        spot: 100,
        lotSize: 75,
        snapshotTime,
        expiry,
        legs: [{ ...baseLeg(), ltp: -1 }],
      }),
    ).toThrow();
  });

  test("marks an unpriceable leg instead of crashing", () => {
    const result = evaluateStrategy({
      spot: 100,
      lotSize: 75,
      snapshotTime: "2026-12-01T09:00:00+05:30",
      expiry: "2026-12-31",
      legs: [{ ...baseLeg(), ltp: 0.01 }],
    });
    expect(result.legs[0]?.iv).toBeNull();
    expect(result.legs[0]?.flag).toContain("IV could not be solved");
    expect(result.payoff).toBeDefined();
  });
});

function baseLeg(): OptionLeg {
  return leg({ strike: 100, type: "CE", action: "BUY", ltp: 5 });
}

describe("normal CDF precision", () => {
  test("matches reference values to 1e-12", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 14);
    expect(normalCdf(1.959963984540054)).toBeCloseTo(0.975, 12);
    expect(normalCdf(-3)).toBeCloseTo(0.0013498980316301, 14);
    expect(normalCdf(1) + normalCdf(-1)).toBeCloseTo(1, 14);
  });
});

describe("README hand calculation and bounded downside", () => {
  test("bull call spread 100/110 at 6/2 matches the README worked example", () => {
    const legs = [
      leg({ strike: 100, type: "CE", action: "BUY", ltp: 6 }),
      leg({ strike: 110, type: "CE", action: "SELL", ltp: 2 }),
    ];
    // Net debit (6 - 2) x 75 = 300; max profit (10 - 4) x 75 = 450; breakeven 100 + 4 = 104.
    const summary = computePayoffSummary(legs, 75);
    expect(summary.maxLoss).toBeCloseTo(-300, 8);
    expect(summary.maxProfit).toBeCloseTo(450, 8);
    expect(summary.breakevens).toHaveLength(1);
    expect(summary.breakevens[0]).toBeCloseTo(104, 8);
  });

  test("a short put's loss is bounded at spot 0, not Unlimited", () => {
    const legs = [leg({ strike: 100, type: "PE", action: "SELL", ltp: 5 })];
    const summary = computePayoffSummary(legs, 1);
    // Worst case: index goes to 0, loss = 100 - 5 = 95 per unit.
    expect(summary.maxLoss).toBeCloseTo(-95, 8);
    expect(summary.maxProfit).toBeCloseTo(5, 8);
    expect(summary.breakevens[0]).toBeCloseTo(95, 8);
  });
});

describe("time zone and date strictness", () => {
  test("rejects a snapshot without an explicit zone and impossible dates", () => {
    expect(() => timeToExpiryYears("2026-12-01T09:00", "2026-12-31")).toThrow(EngineInputError);
    expect(() => timeToExpiryYears("2026-12-01T09:00:00+05:30", "2026-02-30")).toThrow(
      EngineInputError,
    );
  });
});

describe("presets from chain strikes", () => {
  const chain = (strikes: number[]) => {
    const map = new Map<string, number>();
    strikes.forEach((s) => {
      map.set(`${s}CE`, 10);
      map.set(`${s}PE`, 10);
    });
    return (strike: number, type: "CE" | "PE") => map.get(`${strike}${type}`);
  };

  test("ATM is the listed strike nearest spot and step comes from the chain", () => {
    expect(presetAnchor([23900, 23950, 24000, 24050, 24100], 24012)).toEqual({
      atm: 24000,
      step: 50,
    });
    expect(presetAnchor([51800, 51900, 52000, 52100], 51930)).toEqual({ atm: 51900, step: 100 });
  });

  test("iron condor falls back to one-step wings when two-step wings are not listed", () => {
    const strikes = [23800, 23850, 23900, 23950, 24000, 24050, 24100];
    const legs = buildPresetLegs("iron-condor", 24000, strikes, chain(strikes));
    expect(legs.map((l) => `${l.action} ${l.strike} ${l.type}`)).toEqual([
      "BUY 23900 PE",
      "SELL 23950 PE",
      "SELL 24050 CE",
      "BUY 24100 CE",
    ]);
  });

  test("bull call spread uses two-step width when available; missing strikes throw", () => {
    const strikes = [23900, 23950, 24000, 24050, 24100];
    const legs = buildPresetLegs("bull-call-spread", 24000, strikes, chain(strikes));
    expect(legs.map((l) => l.strike)).toEqual([24000, 24100]);
    expect(() => buildPresetLegs("iron-condor", 24000, [24000], chain([24000]))).toThrow(
      EngineInputError,
    );
  });
});

describe("charts and wire format", () => {
  const input = {
    spot: 100,
    lotSize: 1,
    snapshotTime: "2026-12-01T09:00:00+05:30",
    expiry: "2026-12-31",
    legs: [
      leg({ strike: 100, type: "CE", action: "SELL", ltp: 5 }),
      leg({ strike: 100, type: "PE", action: "SELL", ltp: 5 }),
    ],
  };

  test("expiry and today curves share one grid that contains strikes and breakevens", () => {
    const result = evaluateStrategy(input);
    expect(result.expiryCurve.map((p) => p.spot)).toEqual(result.todayCurve.map((p) => p.spot));
    const spots = result.expiryCurve.map((p) => p.spot);
    expect(spots).toContain(100);
    expect(spots).toContain(90);
    expect(spots).toContain(110);
    expect(result.expiryCurve.find((p) => p.spot === 90)?.pnl).toBeCloseTo(0, 8);
  });

  test("today curve converges to the expiry payoff one minute before expiry", () => {
    const result = evaluateStrategy({
      ...input,
      snapshotTime: "2026-12-31T15:29:00+05:30",
      legs: [leg({ strike: 100, type: "CE", action: "BUY", ltp: 0.05 })],
    });
    const far = result.todayCurve.filter((p) => Math.abs(p.spot - 100) > 2);
    for (const point of far) {
      const expiry = result.expiryCurve.find((p) => p.spot === point.spot)!;
      expect(point.pnl).toBeCloseTo(expiry.pnl, 3);
    }
  });

  test("Unlimited survives JSON, where Infinity would become null", () => {
    const wire = toWireResult(evaluateStrategy(input));
    const roundTrip = JSON.parse(JSON.stringify(wire)) as typeof wire;
    expect(roundTrip.payoff.maxLoss).toBe("Unlimited");
    expect(roundTrip.payoff.maxProfit).toBeCloseTo(10, 8);
    expect(JSON.parse(JSON.stringify({ v: Number.NEGATIVE_INFINITY })).v).toBeNull();
  });
});
