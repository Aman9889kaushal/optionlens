import { parseOptionChain } from "./option-chain.parser";

const HEADER = "symbol,expiry,strike,type,ltp,bid,ask,oi";
const row = (strike: number, type: "CE" | "PE", ltp = 10, bid = 9, ask = 11, oi = 100): string =>
  `NIFTY,2026-12-31,${strike},${type},${ltp},${bid},${ask},${oi}`;

describe("option chain CSV validation", () => {
  test("accepts a well formed chain with CE and PE rows", () => {
    const csv = [HEADER, row(24000, "CE"), row(24000, "PE")].join("\n");
    const result = parseOptionChain(csv, "2026-12-31");
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(2);
  });

  test("rejects bid above ask with the exact row number", () => {
    const csv = [HEADER, row(24000, "CE", 10, 12, 11)].join("\n");
    const result = parseOptionChain(csv);
    expect(result.errors[0]).toMatchObject({
      row: 2,
      column: "bid",
      reason: "bid 12 is above ask 11",
    });
    expect(result.rows).toHaveLength(0);
  });

  test("rejects negative prices", () => {
    const csv = [HEADER, row(24000, "PE", -1)].join("\n");
    const result = parseOptionChain(csv);
    expect(result.errors.some((error) => error.column === "ltp")).toBe(true);
  });

  test("rejects duplicate strike and type", () => {
    const csv = [HEADER, row(24000, "CE"), row(24000, "CE")].join("\n");
    const result = parseOptionChain(csv);
    expect(result.errors.some((error) => /duplicate/.test(error.reason))).toBe(true);
  });

  test("rejects an invalid option type", () => {
    const csv = [HEADER, "NIFTY,2026-12-31,24000,XX,10,9,11,100"].join("\n");
    const result = parseOptionChain(csv);
    expect(result.errors.some((error) => error.column === "type" && error.row === 2)).toBe(true);
  });

  test("reports missing headers", () => {
    const result = parseOptionChain("symbol,strike\nNIFTY,24000");
    expect(result.errors[0]?.reason).toContain("Missing required columns");
  });

  test("rejects an expiry that does not match the form input", () => {
    const csv = [HEADER, row(24000, "CE")].join("\n");
    const result = parseOptionChain(csv, "2026-12-30");
    expect(result.errors.some((error) => error.column === "expiry")).toBe(true);
  });

  test("finds columns by header name, in any order and any case", () => {
    const csv = [
      "OI,Type,Strike,Symbol,Expiry,LTP,Bid,Ask",
      "100,CE,24000,NIFTY,2026-12-31,92.2,91,93.4",
    ].join("\n");
    const result = parseOptionChain(csv, "2026-12-31");
    expect(result.errors).toEqual([]);
    expect(result.rows[0]).toMatchObject({
      strike: 24000,
      type: "CE",
      ltp: 92.2,
      bid: 91,
      ask: 93.4,
      oi: 100,
    });
  });

  test("reports every failing row, zero strikes and impossible dates", () => {
    const csv = [
      HEADER,
      row(24000, "CE"),
      "NIFTY,2026-12-31,0,CE,10,9,11,100",
      "NIFTY,2026-02-30,24050,CE,10,9,11,100",
      "NIFTY,2026-12-31,24100,CE,abc,9,11,100",
    ].join("\n");
    const result = parseOptionChain(csv);
    expect(result.errors.map((e) => [e.row, e.column])).toEqual([
      [3, "strike"],
      [4, "expiry"],
      [5, "ltp"],
    ]);
    expect(result.rows).toHaveLength(1);
  });

  test("strips the UTF-8 byte-order mark Excel adds", () => {
    const csv = `${String.fromCharCode(0xfeff)}${HEADER}
${row(24000, "CE")}`;
    expect(parseOptionChain(csv).errors).toEqual([]);
  });

  test("duplicate message names the first row", () => {
    const csv = [HEADER, row(24000, "CE"), row(24000, "PE"), row(24000, "CE")].join("\n");
    expect(parseOptionChain(csv).errors[0]).toMatchObject({
      row: 4,
      reason: expect.stringContaining("row 2"),
    });
  });
});
