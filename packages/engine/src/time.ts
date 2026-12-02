import { EngineInputError } from "./errors";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_PER_YEAR = 365;

// The snapshot must carry its own zone ("Z" or "+05:30"). A bare
// "2026-12-01T09:20" would be parsed in the *server's* local zone, which is UTC
// inside Docker and IST on a laptop: the same input would give two answers.
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** Parses a YYYY-MM-DD expiry and returns 15:30 IST on that date as epoch ms. */
export function expiryInstantMs(expiry: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(expiry);
  if (!match) throw new EngineInputError("Expiry must be a YYYY-MM-DD date");

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    throw new EngineInputError(`Expiry ${expiry} is not a real calendar date`);
  }
  // 15:30 IST = 10:00 UTC on the same calendar date.
  return Date.UTC(year, month - 1, day, 15, 30) - IST_OFFSET_MS;
}

/**
 * Calendar-day time to expiry from the snapshot instant to 15:30 IST on the
 * expiry date, expressed in years. Rejects a snapshot at or after that instant.
 */
export function timeToExpiryYears(snapshotTime: string, expiry: string): number {
  if (!ISO_WITH_ZONE.test(snapshotTime)) {
    throw new EngineInputError(
      "Snapshot time must be ISO 8601 with a time zone, e.g. 2026-12-01T09:20:00+05:30",
    );
  }
  const expiryUtc = expiryInstantMs(expiry);
  const snapshotMs = Date.parse(snapshotTime);

  if (!Number.isFinite(snapshotMs)) throw new EngineInputError("Invalid snapshot time");
  if (snapshotMs >= expiryUtc) {
    throw new EngineInputError("Snapshot is at or after expiry (15:30 IST on the expiry date)");
  }

  return (expiryUtc - snapshotMs) / MS_PER_DAY / DAYS_PER_YEAR;
}
