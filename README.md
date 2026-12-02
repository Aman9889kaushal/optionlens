# OptionLens

OptionLens is an options strategy analyser for European-style index options. Upload an option-chain CSV, build a strategy of one to four legs, and inspect exact expiry payoff, breakevens, maximum profit/loss, net Greeks, a today P&L curve and a beginner-friendly explanation.

> **Quick start:** `docker compose up --build`, open http://localhost:3000 and log in with **demo@optionlens.dev / OptionLens@2026**. The demo account already has the sample NIFTY chain loaded. GitHub publication and the public deployment still need the owner's accounts (see _Deployment_).

## Features

- JWT signup/login with bcryptjs password hashing and a protected `/api/users/me` endpoint.
- Option-chain CSV upload with row-level validation (every failing row and column is listed) and MongoDB persistence.
- Strategy builder: strikes are picked from the uploaded chain and premiums are always the chain LTP (the server re-prices on save). Presets (long straddle, bull call spread, iron condor) are anchored on the strike nearest spot and use the chain's strike step, so they work for NIFTY (50) and BANKNIFTY (100).
- Pure pricing engine: Black–Scholes, bisection IV, Greeks, 15:30 IST expiry handling, exact payoff.
- Analysis snapshots stored in MongoDB; results page with expiry and today curves on one exact grid, a legs table with IV and Greeks, net Greeks, max profit/loss ("Unlimited" where unbounded) and breakevens.
- Nice-to-have (exactly one): IV smile chart across strikes for an uploaded chain.
- Demo user and sample chain seeded automatically on API start.
- `Explain this strategy` with a mock provider and a real LLM provider behind one interface.
- Strict TypeScript, ESLint, Prettier, Jest and a four-service Docker Compose configuration.

## Technology stack

| Layer    | Technology                                                                                                 |
| -------- | ---------------------------------------------------------------------------------------------------------- |
| Frontend | Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, Recharts, Lucide, Axios, React Hook Form, Zod |
| Backend  | NestJS 12, TypeScript, class-validator, JWT, Passport, multer, csv-parse                                   |
| SQL      | PostgreSQL 17, Prisma 7.10.1 with `prisma.config.ts` and `@prisma/adapter-pg`                              |
| NoSQL    | MongoDB 8, Mongoose 9                                                                                      |
| Tooling  | Bun 1.3 workspaces, Jest 30.5, ts-jest 29.4, ESLint 10, Prettier 3, Docker Compose 5                       |

## Architecture and folder structure

```
apps/web/    Next.js App Router UI (landing, auth, dashboard, upload, builder, results, saved)
apps/api/    NestJS REST API (auth, users, option-chain, strategies, pricing, analysis, ai, common)
packages/engine/  Pure TypeScript pricing/payoff engine + Jest tests
docs/        Assignment PDF and requirement checklist
docker-compose.yml   web, api, postgres, mongo
```

Dependency direction is one-way: `web → engine`, `api → engine`. The engine has **no** imports from NestJS, Next.js, React, Mongoose, Prisma, Axios or `node:fs`; ESLint and a Jest architecture test enforce this.

State choices: relational entities (users, strategies, legs) live in PostgreSQL because they have defined relationships; chain and result snapshots live in MongoDB because they are document-shaped and queried by user and time. Forms use React Hook Form with Zod resolvers. The browser stores only the JWT in local storage.

## Local development

```bash
cp .env.example .env            # defaults work for local development
bun install --linker=hoisted
docker compose up -d postgres mongo   # just the databases
bun run prisma:generate
bun run --filter @optionlens/api prisma:migrate   # first run only
bun run dev
```

`bun run dev` builds the engine, then starts the engine watcher, API and web together. Web: `http://localhost:3000`. API: `http://localhost:4000/api`, health at `/api/health`.

`--linker=hoisted` is required: Prisma 7 checks that the CLI and `@prisma/client` resolve as siblings, which Bun's default junction layout does not provide.

### Root scripts

| Script                                                           | Purpose                                  |
| ---------------------------------------------------------------- | ---------------------------------------- |
| `bun run dev`                                                    | Start engine watch, API and web together |
| `bun run build`                                                  | Build engine, API and web                |
| `bun run test`                                                   | Run all Jest suites with one command     |
| `bun run typecheck`                                              | Strict type-check every workspace        |
| `bun run lint` / `bun run format:check`                          | ESLint / Prettier verification           |
| `bun run prisma:validate` / `prisma:migrate` / `prisma:generate` | Database schema tasks                    |

## Environment variables

See `.env.example`. Important values:

- `DATABASE_URL` — PostgreSQL connection string. Inside Docker it must use host `postgres`, not `localhost`.
- `MONGODB_URI` — MongoDB connection string; inside Docker use host `mongo`.
- `JWT_SECRET` — must be replaced with a long random string.
- `RISK_FREE_RATE` — annual rate, default `0.065`.
- `EXPLAIN_PROVIDER` — `mock` (default, no key needed) or `llm`.
- `OPENAI_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `LLM_TIMEOUT_MS` — real provider settings.
- `NEXT_PUBLIC_API_URL` — browser-facing API URL, e.g. `http://localhost:4000/api`.
- `CORS_ORIGIN` — allowed browser origin.
- `DEMO_EMAIL`, `DEMO_PASSWORD` — demo login created on API start (leave `DEMO_EMAIL` empty to disable).

No real secret is committed. `.env` is git-ignored.

## Database setup

1. Populate `.env`.
2. `bun run prisma:generate` to generate the client.
3. Locally: `bun run prisma:migrate -- --name init` applies `apps/api/prisma/migrations/20261201000000_init/migration.sql`.
4. In Docker: the API container runs `prisma migrate deploy` before starting, so `docker compose up --build` needs no manual database step.

MongoDB needs no migration; Mongoose creates collections and the declared indexes on first use.

## API endpoints

| Method | Path                                                | Auth | Purpose                                                      |
| ------ | --------------------------------------------------- | ---- | ------------------------------------------------------------ |
| POST   | `/api/auth/register`                                | no   | Create user, return JWT                                      |
| POST   | `/api/auth/login`                                   | no   | Login, return JWT                                            |
| GET    | `/api/users/me`                                     | yes  | Current user without password hash                           |
| POST   | `/api/option-chain/upload`                          | yes  | Multipart CSV upload + spot, lot size, snapshot time, expiry |
| GET    | `/api/option-chain`                                 | yes  | List user's snapshots (metadata only)                        |
| GET    | `/api/option-chain/:id`                             | yes  | Full snapshot with rows                                      |
| POST   | `/api/strategies`                                   | yes  | Create strategy with 1–4 legs                                |
| GET    | `/api/strategies`                                   | yes  | List saved strategies                                        |
| GET    | `/api/strategies/:id`                               | yes  | Get one strategy                                             |
| PATCH  | `/api/strategies/:id`                               | yes  | Rename / replace legs                                        |
| DELETE | `/api/strategies/:id`                               | yes  | Delete strategy                                              |
| GET    | `/api/strategies/presets/:preset?snapshotId=&lots=` | yes  | Preset built from the chain's strikes and LTPs               |
| POST   | `/api/pricing/evaluate`                             | yes  | Engine evaluation without snapshot persistence               |
| POST   | `/api/analysis/evaluate`                            | yes  | Evaluate and save a result snapshot                          |
| GET    | `/api/analysis/snapshots/:strategyId`               | yes  | Past result snapshots                                        |
| GET    | `/api/ai/provider`                                  | yes  | Active explanation provider                                  |
| POST   | `/api/ai/explain`                                   | yes  | Explain supplied legs and results                            |
| GET    | `/api/health`                                       | no   | Liveness                                                     |

All protected endpoints expect `Authorization: Bearer <token>`. Every error has the same shape, `{ statusCode, message, errors?, path, timestamp }`. `errors` carries structured detail such as the failing CSV rows. Invalid engine inputs (for example a snapshot after expiry) return 400 with the reason, not 500.

Times must carry a zone: `snapshotTime` is ISO 8601 with an offset (`2026-12-01T09:20:00+05:30`), and `expiry` is a plain `YYYY-MM-DD` date. Unbounded profit or loss is returned as the string `"Unlimited"`, because JSON cannot represent `Infinity`.

## Authentication and demo login

Passwords are hashed with bcryptjs (12 rounds) and sessions use a 12-hour JWT. On every start the API makes sure a demo account exists. If that account has no chain yet, it also loads `apps/api/seed/sample-option-chain.csv` into it:

- **Email:** `demo@optionlens.dev`
- **Password:** `OptionLens@2026`

Change `DEMO_EMAIL` / `DEMO_PASSWORD` for a public deployment.

## CSV format

`symbol,expiry,strike,type,ltp,bid,ask,oi` — columns are found by header name (any order, any case).

`sample-option-chain.csv` (repository root, `apps/web/public` and `apps/api/seed`) has 42 rows: NIFTY strikes 23,500 to 24,500 in 50-point steps, CE and PE. `scripts/generate-sample-chain.ts` generates it with the engine's own Black–Scholes pricer, a 13% ATM IV and a downside skew, so every IV is solvable and put–call parity holds. Upload it with:

| Field         | Value                  |
| ------------- | ---------------------- |
| Symbol        | NIFTY                  |
| Expiry        | 2026-12-29             |
| Spot          | 24000                  |
| Lot size      | 75                     |
| Snapshot time | 2026-12-01 09:20 (IST) |

A file with **any** bad row is rejected as a whole, and every problem is listed with its row number (header = row 1) and column. The checks are: bid above ask, negative or non-numeric values, zero strike, missing symbol, invalid type, impossible dates, an expiry that differs from the form, and duplicate strike + type (the message names the first row). The upload is also rejected if the snapshot is at or after 15:30 IST on the expiry date. Maximum file size is 2 MB.

## Testing

```bash
bun run test
```

Current verified result: **15 engine tests** (pricing, IV, Greeks, expiry, payoff, breakevens, edge cases, dependency boundary) and **13 API tests** (CSV validation, AI provider selection and mock output, Part B reversal defect) pass. `bun run typecheck`, `bun run lint`, `bun run format:check` and `bun run build` also pass.

Docker integration tests are separate and require approval before the existing containers are touched.

## How the engine works

The engine prices European options with no dividends. The Black–Scholes call price is `S·N(d1) − K·e^(−rT)·N(d2)` and the put price is `K·e^(−rT)·N(−d2) − S·N(−d1)`, with `d1 = (ln(S/K) + (r + σ²/2)T) / (σ√T)` and `d2 = d1 − σ√T`. Implied volatility is solved by bisection from each leg's LTP; if the price is below intrinsic value or outside the no-arbitrage band, the leg is flagged rather than crashing. `T` is calendar days from the snapshot instant to 15:30 IST on expiry, divided by 365. Theta is per calendar day and vega per one IV percentage point. Sold legs reverse all signs, and every Greek is multiplied by `lots × lot size`.

Expiry payoff is exactly piecewise linear, with kinks only at the strikes. The engine works it out exactly instead of sampling a grid:

1. It evaluates the payoff at spot 0, at every strike, and one point past the highest strike.
2. Max profit and max loss are the largest and smallest of those values.
3. Beyond the highest strike the slope is the net number of long calls. If that slope is positive, profit is "Unlimited"; if negative, loss is "Unlimited".
4. Below the lowest strike the index can only fall to 0, so a short put's loss is **bounded** at strike minus premium. It is never reported as "Unlimited".
5. Breakevens are the exact zero crossings on each linear segment, including the open-ended last segment.

Both chart curves use one spot grid that contains every strike and breakeven, so the plotted kinks and zero crossings are exact. The "today" curve prices each leg with Black–Scholes at its own solved IV.

The standard normal CDF uses the Hart/West double-precision approximation (error below 1e-14). The common Abramowitz–Stegun formula is off by up to 7.5e-8, which is about ₹0.002 on a 24,000 spot and enough to move the IV of a cheap far-OTM option.

### Worked bull call spread (by hand)

Buy the 100 CE at ₹6, sell the 110 CE at ₹2, one lot of 75.

- Net premium paid = `(6 − 2) × 75` = **₹300** (₹4 per unit × 75 units).
- Maximum profit occurs at expiry spot ≥ 110: `(110 − 100 − 4) × 75` = **₹450**.
- Maximum loss occurs at expiry spot ≤ 100: the ₹300 premium paid.
- Breakeven = `lower strike + net premium per unit` = `100 + 4` = **₹104**.

At spot 104 the long call is worth ₹4 and the short call expires worthless, exactly offsetting the ₹4 paid.

## Decimals, rounding and time zones

- **Decimals:** the engine computes in IEEE-754 doubles and never rounds internally. Only the UI rounds: rupees and Greeks to 2 dp, gamma to 4 dp. Tests compare with explicit tolerances (`toBeCloseTo`). Premiums arrive in 0.05 ticks, and double precision is far finer than that, so no decimal library is needed for pricing. A ledger that books real money would use integer paise (see REVIEW.md #12).
- **Time zones:** expiry is a calendar date, and it means **15:30 IST** on that date, computed as `Date.UTC(y, m, d, 15, 30) − 5h30m`, independent of the machine's zone. `snapshotTime` must include an offset; a bare `2026-12-01T09:20` is rejected, because `Date.parse` would read it in the server's zone (UTC in Docker, IST on a laptop). The web form is labelled IST and sends `…+05:30`. Stored instants are UTC in both databases, and the UI formats them back in `Asia/Kolkata`.
- **Year fraction:** calendar days ÷ 365, as the assignment specifies (not trading days ÷ 252). Theta is per calendar day.

## Docker

```bash
docker compose up --build
```

This starts `postgres`, `mongo`, `api` and `web` with no other steps:

- Every variable has a development default, so a fresh clone needs no `.env`.
- The API image applies Prisma migrations, then starts. On boot it seeds the demo user and the sample chain.
- `web` waits until the API health check passes.
- The named volumes `optionlens_postgres_data` and `optionlens_mongo_data` are created on a fresh machine and reused if they already exist.
- `.dockerignore` keeps `.env` and host `node_modules` out of the build context.

Web: http://localhost:3000 · API: http://localhost:4000/api · health: `/api/health`.

## Deployment

Not yet published: it needs the owner's GitHub, hosting and database accounts. Steps:

1. Push to GitHub with a readable commit history.
2. Create PostgreSQL (Neon or Supabase) and MongoDB Atlas databases.
3. Deploy the API to Render or Railway with the Dockerfile at `apps/api/Dockerfile`. Set `DATABASE_URL`, `MONGODB_URI`, a strong `JWT_SECRET`, `CORS_ORIGIN` (the web URL), `DEMO_EMAIL` and `DEMO_PASSWORD`. Migrations run on start.
4. Deploy `apps/web` to Vercel. Set `NEXT_PUBLIC_API_URL` to the public API URL; it is baked in at build time.
5. Smoke test: `/api/health`, demo login, upload the sample CSV, analyse an iron condor, press "Explain".

## Known limitations

- **IV per leg, not a fitted surface.** Each leg's IV comes from its own LTP. Stale or illiquid quotes give noisy IVs, and a strike missing from the chain cannot be priced. The IV smile chart shows the raw per-strike IVs; interpolating a fitted smile is the next step (ANSWERS.md Q4).
- **The LTP is the premium.** Bid/ask are validated and shown but not used. A mid-price option would be easy to add.
- **Spot, not futures, is the underlying.** Indian platforms often use the futures price (Black-76), which is one source of Greek differences (ANSWERS.md Q2).
- **A leg whose IV cannot be solved** (premium outside the no-arbitrage band) is flagged. Its Greeks are left out of the net figures and it contributes zero to the "today" curve. The expiry payoff, which does not need IV, still includes it.
- **Black–Scholes uses no dividends,** as the assignment specifies.
- **The analysis inputs are the strategy's snapshot.** There is no what-if slider (the chosen nice-to-have is the IV smile chart).
- **No end-to-end browser test suite.** The engine, CSV parser, AI guards and the Part B fixture have unit tests; the API flow was checked manually against the Docker stack.
- **Windows tooling:** Jest 30's native `unrs-resolver` binding does not load on some Windows machines, so `postinstall` swaps in a pure-JS resolver (`scripts/patch-unrs.cjs`). Next.js builds with webpack for the same reason.
# optionlens
