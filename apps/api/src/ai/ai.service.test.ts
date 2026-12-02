import { buildMockExplanation } from "./mock-explanation";
import { buildExplainPayload, inventedNumbers } from "./explain-payload";
import { selectProviderName } from "./provider-selection";
import { buildExplainPrompt, EXPLAIN_PROMPT } from "./prompt";

describe("AI provider selection", () => {
  const original = process.env.EXPLAIN_PROVIDER;

  afterEach(() => {
    if (original === undefined) delete process.env.EXPLAIN_PROVIDER;
    else process.env.EXPLAIN_PROVIDER = original;
  });

  test("defaults to the mock provider when no key is configured", () => {
    delete process.env.EXPLAIN_PROVIDER;
    expect(selectProviderName()).toBe("mock");
  });

  test("selects the real provider only when explicitly requested", () => {
    process.env.EXPLAIN_PROVIDER = "llm";
    expect(selectProviderName()).toBe("llm");
    process.env.EXPLAIN_PROVIDER = "MOCK";
    expect(selectProviderName()).toBe("mock");
  });
});

const shortCallRequest = {
  input: { symbol: "NIFTY", spot: 24000, lotSize: 75, expiry: "2026-12-31" },
  result: {
    timeToExpiryYears: 30 / 365,
    legs: [
      {
        leg: { action: "SELL", type: "CE", strike: 24100, lots: 1, ltp: 55.1 },
        iv: 0.1234,
        greeks: { delta: -27.51, theta: 210.4, vega: -1450.2 },
      },
    ],
    netGreeks: { delta: -27.51, gamma: -0.0123, theta: 210.4, vega: -1450.2 },
    payoff: { maxProfit: 4132.5, maxLoss: "Unlimited", breakevens: [24155.1] },
  },
};

describe("mock provider", () => {
  test("explains the bet, worst case, time and volatility using only supplied numbers", () => {
    const text = buildMockExplanation(shortCallRequest);
    expect(text).toContain("sells 1 lot(s) of the 24100 CE");
    expect(text).toContain("gains if the index falls");
    expect(text).toContain("Unlimited because of the sold 24100 CE");
    expect(text).toContain("₹4132.50");
    expect(text).toContain("24155.1");
    expect(text).toContain("adds about ₹210.40");
    expect(text).toMatch(/rise in implied volatility costs about ₹1450.20/);
    expect(text).not.toMatch(/you should|guaranteed|i recommend/i);
    expect(inventedNumbers(text, buildExplainPayload(shortCallRequest))).toEqual([]);
  });

  test("accepts Infinity from an in-process engine result as Unlimited", () => {
    const text = buildMockExplanation({
      ...shortCallRequest,
      result: {
        ...shortCallRequest.result,
        payoff: { ...shortCallRequest.result.payoff, maxLoss: Number.NEGATIVE_INFINITY },
      },
    });
    expect(text).toContain("loss of Unlimited");
  });
});

describe("number guard", () => {
  test("flags numbers the model invented", () => {
    const payload = buildExplainPayload(shortCallRequest);
    expect(inventedNumbers("Max profit is ₹4,132.50 at 24100.", payload)).toEqual([]);
    expect(inventedNumbers("There is a 68% chance of profit.", payload)).toEqual([68]);
  });
});

describe("prompt", () => {
  test("is committed verbatim and injects only the supplied JSON", () => {
    expect(EXPLAIN_PROMPT).toContain("Do NOT give investment advice");
    const prompt = buildExplainPrompt({ spot: 100 });
    expect(prompt).toContain('"spot": 100');
    expect(prompt).not.toContain("{{INPUT}}");
  });
});
