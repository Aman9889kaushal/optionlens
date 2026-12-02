# OptionLens â€” Requirement-to-Implementation Checklist

Source of truth: `docs/Full Stack Developer â€“ Round 1 Assignment.pdf` (all 7 pages).

`[x]` implemented and verified, `[!]` prepared but blocked on user approval, `[ ]` not done.

## Submission deliverables

- [!] GitHub repository link â€” guide prepared; do not publish without approval
- [!] Live deployment URL â€” guide prepared; do not deploy without approval
- [!] Demo login credentials â€” created locally via signup; no published credential
- [x] `sample-option-chain.csv` (root and `apps/web/public`)
- [x] `README.md` with exact `How the engine works` section
- [x] `REVIEW.md` (Part B, 9 genuine defects + executed test)
- [x] `ANSWERS.md` (Part C, 5 answers with word limits and 2 verified sources)
- [x] `AI_USAGE.md`
- [x] `DEMO_SCRIPT.md` (5â€“7 minute script)

## Part A â€” must-have features

### 1. Auth

- [x] Signup, login, bcryptjs hashing, JWT
- [x] Auth guard, protected endpoints, current-user endpoint
- [x] DTO validation; no password hashes returned

### 2. CSV upload

- [x] Parser with negative/bid>ask/duplicate/type/expiry/numeric/malformed validation and row numbers
- [x] Multipart upload with 2 MB limit, MongoDB persistence, metadata and timestamps
- [x] Unit tests for validation

### 3. Strategy builder

- [x] Engine presets (long straddle, bull call spread, iron condor)
- [x] Strategy CRUD with 1â€“4 leg validation, prices from uploaded chain, PostgreSQL persistence
- [x] Web builder with add/remove legs and save

### 4. Engine

- [x] European call/put Blackâ€“Scholes, CDF/PDF, configurable 6.5% rate, no dividends
- [x] Bisection IV with invalid-price and non-convergence handling, leg flagging
- [x] Greeks per leg + net, theta/day, vega/IV point, sold signs, lots Ã— lot size
- [x] 15:30 IST expiry, calendar days/365, timezone-independent, rejects at/after expiry
- [x] Exact payoff, breakevens, max profit/loss, Unlimited handling
- [x] Today P&L curve using per-leg IV
- [x] Input validation, zero-vol and intrinsic boundaries documented
- [x] 15 engine tests incl. all mandatory hand-verified cases + architecture guard

### 5. Results page

- [x] Expiry + today chart, legs table with IV/Greeks, net Greeks, max profit/loss, breakevens, Unlimited labels

### 6. Explain this strategy

- [x] `ExplainService` interface, mock + real provider, env switch
- [x] Prompt in dedicated file, number-only and no-advice constraints, output filter
- [x] Provider-selection tests
### 7. Engine tests â€” all mandatory cases

- [x] Iron condor max profit, max loss, both breakevens
- [x] Short straddle Unlimited loss
- [x] IV recovery, put-call parity, call/put pricing
- [x] Greeks, BUY/SELL signs, multiple lots, invalid inputs, expiry boundaries, numerical edges

## Part A â€” technical requirements

- [x] TypeScript everywhere, strict
- [x] ESLint + Prettier, clean (`exit 0`)
- [x] Bun workspaces, Bun-only installs, hoisted linker for Prisma 7
- [x] Pure engine, no HTTP/DB imports, enforced by ESLint and Jest
- [x] Jest suites run with one command (`bun run test`), 46 tests pass (25 engine + 21 API)
- [x] `docker compose up --build` started all four services after approved backup/migration
- [x] Four services, health checks, dependencies, internal hostnames, external volumes, no committed secrets
- [x] Automatic `prisma migrate deploy` on API startup

## Part B / Part C

- [x] REVIEW.md with plain-English explanation, 9 ranked defects, numerical examples, top-one justification, executed `test.failing` test, honest AI disclosure
- [x] ANSWERS.md with 5 answers (Q1â€“4 within 100â€“250 prose words excluding pasted prompt, Q5 133 words), exact prompt, labelled constructed test case, 2 verified links

## Nice-to-have (exactly one)

- [x] IV smile chart across strikes on the upload page

## QA

- [x] `bun run test` â€” 25 engine + 21 API tests pass
- [x] `bun run typecheck` â€” all workspaces pass
- [x] `bunx eslint .` â€” exit 0
- [x] `bunx prettier --check .` â€” exit 0
- [x] `bun run build` â€” engine, API, web all build
- [x] `docker compose config --quiet` â€” exit 0
- [x] Docker integration run - four services healthy, data preserved, fresh test DB migrations applied
