# AI_USAGE.md

AI tools were used extensively in this assessment, as the assignment explicitly permits. The assistant used was the AI coding agent in the development environment (OpenCode). Below are the five most useful prompts and the places where its output was wrong.

## Most useful prompts

1. **“Audit the existing OptionLens project: read package.json, bun.lock, tsconfig and identify dependency and compatibility problems; propose a monorepo architecture.”** This produced the dependency matrix that led to TypeScript 5.9.3, pinned Prisma 7.10.1 and the Bun workspace layout.

2. **“Implement a pure TypeScript option pricing engine with Black–Scholes, bisection IV, Greeks, 15:30 IST time-to-expiry and exact piecewise-linear payoff/breakevens, with hand-verified Jest tests.”** This produced `packages/engine/src`, including the iron condor and short straddle tests.

3. **“Complete the NestJS backend modules: auth, users, option-chain CSV upload, strategies CRUD, analysis snapshots and an ExplainService with mock and real providers.”** This produced the API module structure and DTO validation layer.

4. **“Build the Next.js App Router pages for landing, auth, dashboard, CSV upload, strategy builder, results and saved strategies, using Axios, React Hook Form, Zod, Recharts and Lucide.”** This produced the client application.

5. **“Review the AI-written trading code on pages 4–5 of the assignment. Find at least eight genuine defects, rank them, and write a unit test for the most dangerous one.”** This produced `REVIEW.md` and the review fixture test — but only after manual correction, described below.

## Where the AI was wrong

### 1. The first payoff solver missed the upper breakeven

The initial `computePayoffSummary()` only searched for roots between adjacent strikes. The short-straddle test therefore failed: it found ₹90 but not ₹110, because the second root lies beyond the highest strike on an unbounded segment.

**How it was noticed:** `bun run test` reported `expected 110, received undefined`.

**How it was fixed:** added a probe point beyond the last strike and an explicit residual-slope root calculation. The test now passes and is kept as regression evidence.

### 2. AI's first Part B review missed the most dangerous bug

The initial review list identified the unweighted average and the missing lot-size turnover, but did not notice that a new position starts at `avgPrice = 0` and that a reversal never resets the average. It therefore ranked the wrong issue first.

**How it was noticed:** I executed the supplied code with a hand-calculated example — buy 1 lot at ₹100, sell 2 lots at ₹120, LTP ₹110. The correct short P&L is +₹750; the code returned −₹4,500 and an average price of ₹50.

**How it was fixed:** added `apps/api/src/review/review-fixture.ts` with the verbatim code and `review.test.ts` with both a documenting test and a `test.failing` test that asserts correct behaviour. `REVIEW.md` was rewritten with the verified numbers.

### 3. The initial dependency plan was not runnable

The first plan pinned TypeScript 7 and Jest 30.5.2. Running `bunx tsc --noEmit`, `bunx jest --listTests` and `prisma generate` showed a ts-jest peer ceiling of `<7`, Prisma CLI/client major mismatch, a Prisma 7 config requirement and a native `unrs-resolver` binding that cannot load on this Windows machine.

**How it was fixed:** TypeScript 5.9.3, Prisma CLI/client 7.10.1 with `prisma.config.ts` and `@prisma/adapter-pg`, and Bun's `--linker=hoisted`. Jest 30.5.2 was retained: a `postinstall` script replaces the un-loadable native `unrs-resolver` binding with an equivalent pure-JavaScript resolver, verified by running all 28 tests. Every change was verified by executing the corresponding command, not assumed.

### 4. A green test suite hid broken user flows

All 28 tests passed and typecheck and lint were clean, yet several end-to-end flows could not work. A second AI pass (Claude Code, prompt: _"Audit every module against the assignment PDF; check the workflow actually works, not just that tests pass"_) read the code path by path and found these:

| Bug                                                                                                                                                     | Why tests missed it                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `JSON.stringify(-Infinity)` is `null`, so "Unlimited" never reached the browser and the results page crashed on `null.toFixed`                          | The engine tests used `Infinity` in-process; nothing crossed JSON |
| The builder sent `id` on each leg and Prisma legs carry `strategyId`, but `forbidNonWhitelisted` rejected both, so **save and analyse returned 400**    | No API integration test                                           |
| Multipart upload fields arrive as strings and `@IsNumber()` rejected `"24000"`, so **every CSV upload failed**                                          | The parser was tested; the DTO was not                            |
| `datetime-local` values had no zone and were parsed in the server's zone (UTC in Docker), a 5h30m error in T                                            | The engine test always passed an explicit offset                  |
| The expiry curve (61 points) and the today curve (41 points) were zipped by index, so the today curve was drawn at the wrong spots                      | No chart test                                                     |
| The CSV parser mapped columns by fixed position, not by header                                                                                          | The test CSVs used the canonical order                            |
| The sample CSV was not arbitrage-free: the 23800 CE was below its no-arbitrage floor and ATM IV was about 3%                                            | Nobody priced the sample                                          |
| `docker-compose.yml` used `external` volumes, and the API Dockerfile never copied source or `prisma/`, so `docker compose up` failed on a clean machine | Compose was only checked with `config --quiet`                    |
| The Part B review missed the short-close sign bug, the most dangerous defect                                                                            | The review examples only closed longs                             |

**How they were fixed:**

- An engine error type that maps to HTTP 400.
- A JSON-safe `toWireResult` that returns "Unlimited".
- Tolerant leg DTOs, with the server re-pricing legs from the chain.
- `@Type(() => Number)` on the multipart DTO.
- Snapshot times must carry an explicit `+05:30`.
- One shared spot grid for both chart curves.
- A header-based CSV parser.
- `scripts/generate-sample-chain.ts`.
- Rewritten Dockerfiles and compose file, checked with a real `docker compose up --build`.
- A new #1 defect in REVIEW.md, verified against the fixture (sell @100, buy back @140 shows +₹6,710 instead of −₹3,000).

**Lesson:** unit tests on pure functions say nothing about the seams: JSON, DTO validation, time zones and Docker. Each of these needed one real request to expose.

## Honesty statement

No AI-generated financial number was accepted without a hand check or a passing test. No API key, deployment account or external service was used. No live deployment or GitHub repository was created.
