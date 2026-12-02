import type { ConfigService } from "@nestjs/config";

export const DEFAULT_RISK_FREE_RATE = 0.065;

/** RISK_FREE_RATE from config as a decimal (0.065 = 6.5%), default 6.5%. */
export function riskFreeRate(config: ConfigService): number {
  const raw = config.get<string>("RISK_FREE_RATE");
  const value = raw === undefined || raw === "" ? DEFAULT_RISK_FREE_RATE : Number(raw);
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`RISK_FREE_RATE must be a decimal between 0 and 1, got "${raw}"`);
  }
  return value;
}
