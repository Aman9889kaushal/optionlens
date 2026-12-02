# REVIEW.md: Part B, review of the AI-written trading code

## 1. Plain-English explanation for a junior developer

The program takes a day's executed trades (`Fill` objects) for option contracts and works out three things: what is still open, how much money was made or lost, and what it cost in charges.

`buildPositions()` groups fills by symbol into `Position` objects. Each position tracks three numbers:

- `qty`: units still open. Positive means long (bought), negative means short (sold).
- `avgPrice`: the average entry price.
- `realised`: profit already locked in by closing trades.

One lot is `LOT_SIZE = 75` units. A fill in the same direction as the position is treated as opening or adding to it. A fill in the opposite direction is treated as closing, and books realised P&L for the units closed.

`dayPnl()` adds up three parts:

- realised P&L from every position;
- unrealised P&L on what is still open, using the last traded price (`ltp`);
- charges: ₹20 brokerage per fill plus an illustrative 0.1% STT on premium turnover.

It then rounds and returns realised, unrealised, charges and total.

That is the intent. The code compiles and returns believable numbers, but it contains the defects below. **The first one alone can make a losing day look like a winning one.**

The supplied code is kept unchanged in `apps/api/src/review/review-fixture.ts`. Line numbers below refer to that file. Every numerical example was run against that file (`apps/api/src/review/review.test.ts`).

## 2. Defects, ranked from most to least dangerous

### #1: Closing a short books P&L with the wrong sign (MOST DANGEROUS)

**Line 27:** `pos.realised += (f.price - pos.avgPrice) * closing;`

**Why it is wrong:** `price − entry` is the profit per unit only when you **close a long** (sell above where you bought). When you **close a short**, you buy back what you sold, and the profit is `entry − price`. The code uses the long formula for both directions. Option sellers close shorts all day: short straddles, iron condors, covered calls. For them every result is mirrored.

**Run against the supplied code:** sell 1 lot at ₹100, buy it back at ₹140. The trader lost `(100 − 140) × 75 = −₹3,000`. The code reports **realised +₹6,750 and total +₹6,710**. With the halving bug (#2) fixed, it would still show +₹3,000 for a −₹3,000 trade.

**On screen:** a losing short shows as a profit and a winning short shows as a loss. The P&L line is green on a red day.

### #2: The first fill halves its own entry price

**Line 23:** `pos.avgPrice = (pos.avgPrice + f.price) / 2;` runs for a new position whose `avgPrice` starts at `0`.

**Why it is wrong:** a single buy at ₹100 records an entry of ₹50 (verified in the test). Every realised and unrealised number built on it is wrong. For a long, the entry looks cheaper than it was, so profit is overstated. In #1's example it is the reason +₹3,000 becomes +₹6,750.

**On screen:** open positions look far more profitable (or less losing) than they are.

### #3: Reversal keeps the old average price

**Lines 25–28:** in the `else` branch, when a fill is larger than the open position, `qty` changes sign but `avgPrice` is never reset.

**Why it is wrong:** the extra units are a _new_ position opened at this fill's price. Also, `closing` correctly limits realised P&L to the closed units, but the leftover units keep the old long's entry.

**Run:** buy 1 lot at ₹100, then sell 2 lots at ₹120, LTP ₹110. The correct result is a new short at ₹120 worth **+₹750**. The code reports **−₹4,500**.

**On screen:** the sign and size of unrealised P&L on the flipped position are wrong.

### #4: Adding to a position uses an unweighted average

**Line 23.** `(oldAvg + newPrice) / 2` ignores quantity. Buying 1 lot at ₹100 and then 2 lots at ₹200 should average `(75×100 + 150×200) / 225 = ₹166.67`. The code gives ₹150, and with #2 it gives ₹125.

**On screen:** the entry price is biased toward whichever fill happened to be smaller, so unrealised P&L is wrong in both directions.

### #5: A position closed to zero keeps its stale average

**Lines 22–23.** After a full close the position stays in the map with `qty = 0` and the old `avgPrice`. The next opening trade averages with that stale value instead of starting fresh.

**On screen:** a new trade inherits a price from a trade that has already been closed.

### #6: One lot size (75) for every symbol

**Lines 12 and 19.** `LOT_SIZE = 75` is applied to every fill. The `Fill.symbol` comment itself shows BANKNIFTY contracts, and BANKNIFTY does not have NIFTY's lot size. Lot sizes also change when NSE revises them.

**Why it matters:** quantity, realised, unrealised and turnover are all multiplied by the wrong number for every non-NIFTY fill.

**On screen:** BANKNIFTY P&L and exposure are overstated or understated by a constant factor. The size of the risk is wrong.

### #7: STT turnover omits the lot size

**Line 45:** `const turnover = f.price * f.lots;`. Price is per unit, so turnover is `price × lots × lot size`. One lot at ₹100 has turnover ₹7,500, not ₹100. STT should be ₹7.50, not ₹0.10.

**On screen:** charges are about 75× too small, so net P&L is overstated.

### #8: A missing LTP turns the whole day into `NaN`, even for closed positions

**Line 42:** `unrealised += (ltp[p.symbol] - p.avgPrice) * p.qty;`. There is no check that the LTP exists. Fully closed positions stay in the map with `qty = 0`, and `(undefined − avg) × 0` is still `NaN`. A trader who traded in and out of a contract (so has no reason to send its LTP) gets `unrealised: NaN, total: NaN` for the whole day. Verified: `NaN` serialises as `null` in JSON.

**On screen:** the P&L shows `NaN` or blank, with no data-quality error. Skip `qty === 0` positions and fail loudly on a missing LTP for open ones.

### #9: Fills are processed in array order, not time order

**Line 18.** `Fill.time` is never used. Broker APIs can deliver fills out of order. Averages, reversals and realised P&L all depend on the sequence, so the same set of fills can produce different P&L depending on delivery order.

### #10: Duplicate fill IDs are not detected

`Fill.id` is never used. A retried or replayed broker message doubles the position, the realised P&L and the brokerage. Deduplicate on `id`.

### #11: STT is charged on buys as well as sells

**Lines 44–47.** For options in India, STT is levied on the **sell** side premium only. The rate here is illustrative, but charging it on every fill doubles the STT for a round trip.

**On screen:** charges are overstated (a smaller effect than #7, in the other direction).

### #12: Each component is rounded separately

**Lines 51–54.** Rounding realised, unrealised, charges and total independently can make `total ≠ realised + unrealised − charges` on screen. Example: `0.4 + 0.4` rounds to `0 + 0`, but the total rounds to `1`. Round once from paise, or carry integer paise throughout.

### Not counted as defects

- **₹20 brokerage per fill vs per order:** one order can produce several partial fills, which this code would charge several times. But the code has no order ID and the assignment gives only "per order", so I note it rather than count it.
- **Floating point on rupees:** a minor issue at these magnitudes. Integer paise would be the production fix.

## 3. Most dangerous mistake: why #1

#1 flips the **sign** of realised P&L for every closed short, and closing shorts is the core activity of an option seller. The magnitude errors (#2, #4, #6, #7) distort numbers but usually keep their direction. #1 turns a −₹3,000 trade into +₹6,710 on the screen. It does not need any unusual sequence: one sell and one buy-back is enough. A trader who believes the day is green will size up the next day or hold a losing short into a rally. #3 can also flip a sign, but only after a reversal, which is far rarer.

## 4. Unit test that would have caught it

Committed in `apps/api/src/review/review.test.ts` and run by `bun run test`:

```ts
test.failing("a short sold at 100 and bought back at 140 realises -3,000", () => {
  const pnl = dayPnl([fill("1", "SELL", 1, 100), fill("2", "BUY", 1, 140)], {
    "NIFTY 29DEC 24000 CE": 140,
  });
  expect(pnl.realised).toBe(-3000); // supplied code returns +6750
  expect(pnl.total).toBeLessThan(0); // supplied code returns +6710
});
```

The assertions state the **correct** behaviour. `test.failing` makes the suite green _because_ the supplied code is wrong. Fixing the code turns it red, and then it becomes a normal `test`. A companion test records the exact wrong values (+6,750 / +6,710), and the same file has the reversal (#3) tests.

## 5. AI usage disclosure

I used AI for this part, and it did **not** find everything on the first pass.

- **First pass:** the AI proposed the unweighted-average (#4) and turnover (#7) issues. It missed the first-fill halving (#2) and the reversal (#3). I found those by running a hand-calculated two-fill example against the code.
- **Second pass (Claude):** it found the short-close sign defect (#1), the BANKNIFTY lot size (#6), the `NaN` from closed positions (#8) and the sell-side-only STT (#11). It confirmed #1 by running sell @100 / buy @140 against the unmodified fixture and getting +₹6,710 instead of −₹3,000.

So the review that first looked "complete" with nine defects had missed the most dangerous one. That is the reason every claim above is backed by an executed example.
