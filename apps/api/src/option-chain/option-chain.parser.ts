import { parse } from "csv-parse/sync";
import type { ChainRow } from "../mongo/schemas/option-chain-snapshot.schema";

export interface ChainValidationError {
  /** 1-based line number in the file, header = row 1, so it matches a spreadsheet. */
  row: number;
  column?: string;
  reason: string;
}

export interface ParsedChain {
  rows: ChainRow[];
  errors: ChainValidationError[];
}

const BYTE_ORDER_MARK = new RegExp(`^${String.fromCharCode(0xfeff)}`);

const REQUIRED_HEADERS = ["symbol", "expiry", "strike", "type", "ltp", "bid", "ask", "oi"] as const;
type Header = (typeof REQUIRED_HEADERS)[number];

function isRealDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * Parses and validates an option-chain CSV. Columns are located by header name
 * (any order, case-insensitive). Every problem is reported with its row number;
 * a file with any error is rejected as a whole by the service.
 * Pure: no MongoDB or HTTP, so it is unit tested directly.
 */
export function parseOptionChain(csv: string, expectedExpiry?: string): ParsedChain {
  const rows: ChainRow[] = [];
  const errors: ChainValidationError[] = [];

  let records: string[][];
  try {
    // Excel's "CSV UTF-8" adds a byte-order mark that would corrupt the first header.
    records = parse(csv.replace(BYTE_ORDER_MARK, ""), {
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as string[][];
  } catch (error) {
    return {
      rows: [],
      errors: [{ row: 0, reason: `Malformed CSV: ${(error as Error).message}` }],
    };
  }

  const header = (records[0] ?? []).map((name) => name.trim().toLowerCase());
  const missing = REQUIRED_HEADERS.filter((name) => !header.includes(name));
  if (missing.length > 0) {
    return {
      rows: [],
      errors: [{ row: 1, reason: `Missing required columns: ${missing.join(", ")}` }],
    };
  }
  const columnIndex = Object.fromEntries(
    REQUIRED_HEADERS.map((name) => [name, header.indexOf(name)]),
  ) as Record<Header, number>;

  const seen = new Map<string, number>();

  for (let i = 1; i < records.length; i += 1) {
    const record = records[i] ?? [];
    const rowNumber = i + 1;
    const rowErrors: ChainValidationError[] = [];
    const fail = (reason: string, column?: Header) =>
      rowErrors.push({ row: rowNumber, ...(column ? { column } : {}), reason });
    const get = (name: Header): string => (record[columnIndex[name]] ?? "").trim();

    const symbol = get("symbol");
    const expiry = get("expiry");
    const type = get("type").toUpperCase();

    const numbers = {} as Record<"strike" | "ltp" | "bid" | "ask" | "oi", number>;
    for (const name of ["strike", "ltp", "bid", "ask", "oi"] as const) {
      const raw = get(name);
      const value = raw === "" ? Number.NaN : Number(raw);
      numbers[name] = value;
      if (!Number.isFinite(value)) fail(`${name} must be a number (got "${raw}")`, name);
      else if (value < 0) fail(`${name} cannot be negative (got ${value})`, name);
    }
    if (Number.isFinite(numbers.strike) && numbers.strike === 0) {
      fail("strike must be greater than 0", "strike");
    }

    if (symbol.length === 0) fail("symbol is required", "symbol");
    if (type !== "CE" && type !== "PE") fail(`type must be CE or PE (got "${type}")`, "type");
    if (!isRealDate(expiry)) {
      fail(`expiry must be a real YYYY-MM-DD date (got "${expiry}")`, "expiry");
    } else if (expectedExpiry && expiry !== expectedExpiry) {
      fail(
        `expiry ${expiry} does not match the expiry entered in the form (${expectedExpiry})`,
        "expiry",
      );
    }
    if (Number.isFinite(numbers.bid) && Number.isFinite(numbers.ask) && numbers.bid > numbers.ask) {
      fail(`bid ${numbers.bid} is above ask ${numbers.ask}`, "bid");
    }

    const key = `${symbol.toUpperCase()}|${expiry}|${numbers.strike}|${type}`;
    const firstSeen = seen.get(key);
    if (firstSeen !== undefined) {
      fail(`duplicate strike + type ${numbers.strike} ${type} (first seen on row ${firstSeen})`);
    } else {
      seen.set(key, rowNumber);
    }

    if (rowErrors.length > 0) {
      errors.push(...rowErrors);
      continue;
    }
    rows.push({
      symbol,
      expiry,
      strike: numbers.strike,
      type: type as "CE" | "PE",
      ltp: numbers.ltp,
      bid: numbers.bid,
      ask: numbers.ask,
      oi: numbers.oi,
    });
  }

  return { rows, errors };
}
