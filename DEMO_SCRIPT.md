# DEMO_SCRIPT.md — 5–7 minute English screen recording

Use this as a prompt sheet, not a word-for-word script. Only demonstrate features that you have actually run locally. If a step cannot be shown, say so honestly.

## 0:00–0:40 — Introduction

“Hi, I’m [name]. This is OptionLens, an options strategy analyser. It accepts an option-chain CSV, lets you build up to four legs, and shows exact payoff, breakevens, Greeks and a plain-English explanation. The pricing engine is a pure TypeScript package with no HTTP or database code, so every number can be tested in isolation.”

Show the repository root and the `apps/web`, `apps/api`, `packages/engine` folders.

## 0:40–1:20 — Architecture

Open `README.md` and point at the folder tree. Explain: Next.js App Router frontend, NestJS REST API, PostgreSQL for users and strategies, MongoDB for chain and result snapshots. Mention `bun run dev` starts engine watch, API and web together.

## 1:20–1:50 — Login / signup

Open the landing page, click Sign up, create a local demo account, then log out and log in again. Show the JWT being stored and the `/api/users/me` call succeeding in the network tab.

_If you did not create a demo account before recording, say: “I’m creating this account now; it is a local demo account, not a published credential.”_

## 1:50–2:40 — CSV upload

Log in as demo@optionlens.dev / OptionLens@2026. Go to Upload chain. Download the sample CSV, fill NIFTY, expiry 2026-12-29, spot 24000, lot size 75, snapshot 2026-12-01 09:20 (IST), then upload it. Show the success message with row count. Then upload a deliberately broken CSV (one row with bid > ask) and show the exact row number and reason. Explain that validation is pure and unit-tested.

## 2:40–3:30 — Strategy builder

Open Strategy builder. Select the uploaded snapshot. Click **Iron condor** preset and show that the strikes are picked around the ATM strike nearest spot and that premiums are the chain LTP (with bid/ask), not typed by hand. Change a strike and show the premium updating from the chain. Press Analyse, then Save strategy. Show it appearing under Saved strategies.

## 3:30–4:40 — Analysis results

Open the saved strategy's analysis (it runs automatically). Point to:

- the expiry payoff and today's theoretical P&L curves on one Recharts chart;
- max profit, max loss and both breakevens;
- the legs table with IV and Greeks;
- net Greeks with correct negative signs on sold legs.

Explain that breakevens are solved mathematically from the piecewise-linear payoff, not read from the chart. Then build a short straddle and show max loss "Unlimited", and a single short put whose max loss is bounded (strike − premium) because the index cannot go below 0.

## 4:40–5:10 — AI explanation

Click **Explain this strategy**. Show the mock-provider explanation and point out that it only uses numbers from the result and ends with no advice. Mention `EXPLAIN_PROVIDER=llm` switches to the real provider when a key is configured, and that the prompt is in `apps/api/src/ai/prompt.ts`.

## 5:10–6:10 — Engine walkthrough

Open `packages/engine/src/payoff.ts` and `black-scholes.ts`. Explain:

- payoff per leg is signed quantity × (intrinsic − premium);
- breakevens come from solving each linear segment, including the unbounded segment beyond the last strike;
- IV is solved by bisection and a bad leg is flagged, never crashed;
- theta is per calendar day, vega per one IV point.

Show `bun run test` output: 15 engine tests plus 13 API tests passing.

## 6:10–6:40 — One Part B mistake

Open `REVIEW.md` at defect #1. Explain: “After a long is reversed into a short, the code keeps the old average price. In the verified example it reports −₹4,500 where the correct unrealised P&L is +₹750. A trader could think a profitable short is a loss.” Show the `test.failing` test in `apps/api/src/review/review.test.ts`.

## 6:40–7:00 — Conclusion and limitations

“What is not finished: deployment and the GitHub link are prepared in the guide but not published because that needs approval; the nice-to-have IV smile chart is the next optional step; Docker database migration needs a verified backup and explicit approval before the existing containers are stopped. Everything demonstrated above was run locally and the test suite passes.”

End the recording.
