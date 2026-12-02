/**
 * Thrown for invalid engine inputs (bad dates, snapshot after expiry, empty
 * strategy...). The API maps it to HTTP 400 instead of a generic 500, so the
 * user sees the real reason.
 */
export class EngineInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EngineInputError";
  }
}
