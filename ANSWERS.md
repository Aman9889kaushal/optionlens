# ANSWERS.md — Part C

## 1. System design — live Greeks for 2,000 users

Greeks are a function of the _contract and market inputs_, not of the user. For a given NIFTY snapshot, spot, expiry, strike and IV are identical for all 2,000 users. I would therefore compute implied volatility and per-strike Greeks **once per strike per snapshot** (about 200 calculations per symbol per second), cache them under a key such as `greeks:NIFTY:<expiry>:<snapshotId>`, and invalidate on the next snapshot. A per-user recomputation of the same 200 strikes would waste roughly 400,000 Black–Scholes evaluations per second.

Each user's net Greeks are then a cheap linear combination: multiply the cached per-leg Greeks by that user's signed quantity (lots × lot size, negative for sold legs) and sum at most four legs. That is done only when the user's strategy changes or when a new snapshot arrives for a strategy they are viewing.

Updates reach browsers over WebSockets or Server-Sent Events. The API publishes a compact message containing the new snapshot version and the changed per-strike values; the client updates its existing chart rather than polling the whole result. I would cache: the raw chain snapshot, the IV surface, per-strike Greeks, and serialised per-user net Greeks keyed by strategy id. A Redis stream or Mongo change stream can fan out snapshot versions. Stale clients are discarded by comparing snapshot ids. This keeps computation O(strikes) instead of O(strikes × users) while still giving every user live P&L.

## 2. Why an iron condor's net delta differs by about 20%

The likely causes are all inputs to Black–Scholes and the final scaling. I would check them in this order:

1. **Spot and timestamp** — are both platforms using the same underlying price and the same snapshot instant? A few points of NIFTY can move delta materially.
2. **Spot vs futures as the underlying** — many Indian platforms price index options off the futures price (Black-76) rather than spot. The futures price sits above spot by the carry, which shifts every strike's moneyness and so every leg's delta.
3. **Time to expiry** — my engine uses calendar days from snapshot time to 15:30 IST on expiry, divided by 365. A broker may use trading days, 252, or a different expiry cut-off.
4. **Risk-free rate** — mine defaults to 6.5% from config; the broker may use a different rate or yield curve.
5. **IV per leg** — my engine solves IV from each leg's LTP by bisection. If the broker uses a smoothed smile or a different LTP/bid-ask mid, deltas differ.
6. **Contract inputs** — lot size and contract multiplier (75 for NIFTY), number of lots, and whether "one lot" means 75 or 150 units.
7. **Signs and conventions** — sold legs must have negative delta; some platforms display absolute values. Put delta is `N(d1) − 1`, not `N(d1)`.
8. **Rounding** — four decimals versus two cannot explain 20%.

Debugging: take one leg, print spot, strike, years, rate, IV and quantity; compute delta by hand; compare with the broker's single-leg delta. Repeat per leg, then sum signed values. The first divergent leg identifies the wrong input. A 20% gap usually means lot-size scaling or a time convention.

## 3. Prompt engineering for “Explain this strategy”

The exact prompt is in `apps/api/src/ai/prompt.ts` and is reproduced here verbatim:

```
You are a patient teaching assistant explaining an options strategy to a complete beginner.

You will receive a JSON object with the exact legs, premiums, quantities and calculated results. Use ONLY the numbers and leg directions present in that JSON. Never invent a strike, premium, Greek, breakeven, probability or P&L value, and do not do your own arithmetic. If a value is missing, say it was not supplied.

Rules you must obey:
1. Explain what the trader is betting on. Treat every BUY leg as paying premium and every SELL leg as receiving premium. A sold call benefits from the underlying staying below its strike; a sold put benefits from it staying above its strike. Use the sign of netGreeks.delta for direction: positive means the position gains if the index rises, negative means it gains if the index falls.
2. State the worst-case loss and the maximum profit using the supplied values (rupees for the whole position). If a value is "Unlimited", say so plainly and name the sold leg that creates that unlimited exposure.
3. State every supplied breakeven point.
4. Explain how passing time affects the position using the supplied netGreeks.theta (rupees per calendar day), and how a volatility change affects it using the supplied netGreeks.vega (rupees per 1 IV point). Use only those signs and magnitudes.
5. Write three short paragraphs in plain English. Use rupee amounts exactly as supplied.
6. Do NOT give investment advice, recommendations, predictions, or say that a strategy is safe, guaranteed, or likely to win. Do not tell the reader what to trade.
7. Do not add any number that is not present in the JSON.

Input JSON:
{{INPUT}}

Write the explanation now.
```

`{{INPUT}}` is not the raw API result. `buildExplainPayload()` (`apps/api/src/ai/explain-payload.ts`) sends a compact JSON with legs, premiums, IV, rounded Greeks, max profit/loss, breakevens and days to expiry. The 120-point chart curves are left out, so the model has fewer numbers to copy wrongly.

- **Invented numbers:** rule 7 forbids new numbers and the model never does arithmetic. The model receives results; it does not calculate them. After the call, `inventedNumbers()` pulls every number out of the reply and checks it against the payload. Any number not in the payload rejects the whole reply with an error, so no invented figure reaches the screen.
- **Direction of sold legs:** rule 1 states the SELL rules in words and ties direction to the sign of `netGreeks.delta`, a number the engine has already signed correctly for sold legs.
- **Advice:** rule 6 forbids it, and a phrase filter rejects "you should", "I recommend", "guaranteed", "risk-free" and similar.

**A bad output I actually saw:** the engine returns `maxLoss = -Infinity` for a short straddle, and `JSON.stringify(-Infinity)` is `null`. The explainer therefore received `"maxLoss": null`, and the mock provider printed "the supplied maximum loss is null". A real model would have had to guess. The fix had two parts. The engine now serialises unbounded values as the string `"Unlimited"` (`toWireResult`). Rule 2 now says to name the sold leg that creates the unlimited exposure, so the output reads "…Unlimited because of the sold 24100 CE".

**Honesty note:** no LLM API key was available while building, so I have not seen a live model's bad output. The case above came from the mock provider running on real engine output.

## 4. Volatility smile and skew

A volatility smile is the pattern seen when implied volatility is plotted against strike for one expiry: out-of-the-money and in-the-money options usually carry higher IV than at-the-money options. Index options more often show a **skew** or smirk, with downside puts at higher IV than upside calls, reflecting demand for crash protection. Black–Scholes assumes one constant volatility, so it predicts a flat line; after the 1987 crash markets began pricing fat tails and skew, and the flat assumption failed (Wikipedia, “Volatility smile”; Investopedia, “What Is a Volatility Smile?”).

Using one IV for every strike misprices wings. A deep out-of-the-money put priced with ATM IV will be too cheap, and its delta and vega will be wrong; a spread combining such strikes gets the wrong net Greeks and breakeven risk profile. The correct input is a strike-specific IV surface.

OptionLens currently solves IV **per leg from its own LTP**, so a straddle's call and put legs can receive different IVs. That is a step toward the surface, but it is not a full smile model: the IVs are inferred independently from possibly stale LTPs and are not interpolated across strikes. The honest next step is to store the uploaded chain's IV smile, interpolate IV for a missing strike, and price all legs from that surface. This is documented as a limitation in the README.

Sources read:

- https://en.wikipedia.org/wiki/Volatility_smile
- https://www.investopedia.com/terms/v/volatilitysmile.asp

## 5. Explaining naked straddle risk to a non-expert

Selling a straddle means you promise to take the losses if the index moves a long way in either direction. Most weeks the move is small and you keep the premium, so it can feel like easy money. But one big move, up or down, can cost far more than many small wins.

Think of it like collecting a small fee to stand in front of a door. Most days nobody pushes hard. One day someone does, and the door knocks you over. The fee does not cover that.

What you can earn is capped at the fee you collect. What you can lose is not: a sharp jump up has no limit, and a crash down can cost many weeks of fees in a day. Winning often is not the same as being safe — what matters is how much you lose on the rare bad day.
