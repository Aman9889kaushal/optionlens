/**
 * All times in the UI are IST, whatever the browser's zone. The API always
 * receives an ISO string with an explicit +05:30 offset, so neither the
 * browser's nor the server's local zone can shift the snapshot.
 */
const IST_OFFSET_MS = 330 * 60 * 1000;

/** "2026-12-01T09:20" (datetime-local, read as IST) -> "2026-12-01T09:20:00+05:30". */
export function istInputToIso(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return value;
  return `${value.length === 16 ? `${value}:00` : value}+05:30`;
}

/** Any ISO instant -> "2026-12-01T09:20" in IST, for a datetime-local input. */
export function isoToIstInput(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "";
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 16);
}

/** Any ISO instant -> "01 Dec 2026, 09:20 IST". */
export function formatIst(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return `${new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ms))} IST`;
}
