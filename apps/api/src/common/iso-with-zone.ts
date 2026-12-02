/**
 * ISO 8601 date-time that carries its own zone ("Z" or "+05:30"). Without a
 * zone, Date.parse uses the server's local zone (UTC in Docker), which would
 * silently shift every snapshot by 5h30m.
 */
export const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
export const ISO_WITH_ZONE_MESSAGE =
  "snapshotTime must be ISO 8601 with a time zone, e.g. 2026-12-01T09:20:00+05:30";
export const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
