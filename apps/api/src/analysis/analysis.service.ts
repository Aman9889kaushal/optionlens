import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectModel } from "@nestjs/mongoose";
import {
  evaluateStrategy,
  toWireResult,
  type OptionLeg,
  type WireEngineResult,
} from "@optionlens/engine";
import { Model } from "mongoose";
import { riskFreeRate } from "../common/risk-free-rate";
import {
  AnalysisResult,
  type AnalysisResultDocument,
} from "../mongo/schemas/analysis-result.schema";
import { AnalyzeDto } from "./dto/analyze.dto";

function toEngineLegs(dto: AnalyzeDto): OptionLeg[] {
  return dto.legs.map((leg, index) => ({
    id: leg.id ?? `leg-${index + 1}`,
    symbol: leg.symbol ?? `${leg.strike} ${leg.type}`,
    strike: leg.strike,
    type: leg.type,
    action: leg.action,
    lots: leg.lots,
    ltp: leg.ltp,
  }));
}

@Injectable()
export class AnalysisService {
  private readonly rate: number;

  constructor(
    config: ConfigService,
    @InjectModel(AnalysisResult.name) private readonly model: Model<AnalysisResultDocument>,
  ) {
    this.rate = riskFreeRate(config);
  }

  /** Pure engine call, no persistence. */
  evaluate(dto: AnalyzeDto): WireEngineResult {
    const input = {
      spot: dto.spot,
      lotSize: dto.lotSize,
      snapshotTime: dto.snapshotTime,
      expiry: dto.expiry,
      legs: toEngineLegs(dto),
    };
    return toWireResult(evaluateStrategy(input, this.rate));
  }

  /** Evaluates and stores the computed result snapshot in MongoDB. */
  async analyze(
    dto: AnalyzeDto,
    userId: string,
  ): Promise<{ result: WireEngineResult; snapshotId: string; riskFreeRate: number }> {
    const result = this.evaluate(dto);
    const snapshot = await this.model.create({
      userId,
      strategyId: dto.strategyId ?? "adhoc",
      snapshotId: dto.snapshotId,
      input: { ...dto, legs: toEngineLegs(dto), riskFreeRate: this.rate },
      result: result as unknown as Record<string, unknown>,
    });
    return { result, snapshotId: snapshot.id as string, riskFreeRate: this.rate };
  }

  findByStrategy(strategyId: string, userId: string) {
    return this.model.find({ strategyId, userId }).sort({ createdAt: -1 }).limit(20).lean().exec();
  }
}
