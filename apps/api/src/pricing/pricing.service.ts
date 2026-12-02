import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { evaluateStrategy, toWireResult, type WireEngineResult } from "@optionlens/engine";
import { riskFreeRate } from "../common/risk-free-rate";
import type { EvaluateStrategyDto } from "./dto/evaluate-strategy.dto";

/** Stateless engine call (no MongoDB write); useful for quick what-if requests. */
@Injectable()
export class PricingService {
  private readonly rate: number;

  constructor(config: ConfigService) {
    this.rate = riskFreeRate(config);
  }

  evaluate(dto: EvaluateStrategyDto): WireEngineResult {
    return toWireResult(
      evaluateStrategy(
        {
          spot: dto.spot,
          lotSize: dto.lotSize,
          snapshotTime: dto.snapshotTime,
          expiry: dto.expiry,
          legs: dto.legs.map((leg, index) => ({
            id: leg.id ?? `leg-${index + 1}`,
            symbol: leg.symbol ?? `${leg.strike} ${leg.type}`,
            strike: leg.strike,
            type: leg.type,
            action: leg.action,
            lots: leg.lots,
            ltp: leg.ltp,
          })),
        },
        this.rate,
      ),
    );
  }
}
