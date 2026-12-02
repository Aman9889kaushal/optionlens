import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { buildPresetLegs, type PresetName } from "@optionlens/engine";
import { type ChainSnapshot, OptionChainService } from "../option-chain/option-chain.service";
import { PrismaService } from "../prisma/prisma.service";
import { CreateStrategyDto, StrategyLegDto, UpdateStrategyDto } from "./dto/strategy.dto";

type StrategyWithLegs = Awaited<ReturnType<PrismaService["strategy"]["findFirst"]>> & {
  legs: Array<{
    id: string;
    strike: number;
    type: "CE" | "PE";
    action: "BUY" | "SELL";
    lots: number;
    ltp: number;
  }>;
};

@Injectable()
export class StrategiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly chains: OptionChainService,
  ) {}

  /** Prices every leg from the chain; a strike/type the chain does not list is rejected. */
  private priceLegs(snapshot: ChainSnapshot, legs: StrategyLegDto[]) {
    return legs.map((leg, index) => {
      const quote = OptionChainService.quote(snapshot.rows, leg.strike, leg.type);
      if (!quote) {
        throw new BadRequestException(
          `Leg ${index + 1}: the chain has no ${leg.type} quote at strike ${leg.strike}`,
        );
      }
      return {
        strike: leg.strike,
        type: leg.type,
        action: leg.action,
        lots: leg.lots,
        ltp: quote.ltp,
      };
    });
  }

  /** API shape: dates as plain strings so the client never re-interprets a zone. */
  private present(strategy: NonNullable<StrategyWithLegs>) {
    return {
      id: strategy.id,
      name: strategy.name,
      symbol: strategy.symbol,
      spot: strategy.spot,
      lotSize: strategy.lotSize,
      snapshotId: strategy.snapshotId,
      snapshotTime: strategy.snapshotTime.toISOString(),
      expiry: strategy.expiry.toISOString().slice(0, 10),
      createdAt: strategy.createdAt.toISOString(),
      legs: strategy.legs.map((leg) => ({
        id: leg.id,
        symbol: `${strategy.symbol} ${leg.strike} ${leg.type}`,
        strike: leg.strike,
        type: leg.type,
        action: leg.action,
        lots: leg.lots,
        ltp: leg.ltp,
      })),
    };
  }

  async create(userId: string, dto: CreateStrategyDto) {
    const snapshot = await this.chains.findOwned(dto.snapshotId, userId);
    const legs = this.priceLegs(snapshot, dto.legs);
    const strategy = await this.prisma.strategy.create({
      data: {
        userId,
        name: dto.name.trim(),
        symbol: snapshot.symbol,
        spot: snapshot.spot,
        lotSize: snapshot.lotSize,
        snapshotId: dto.snapshotId,
        snapshotTime: new Date(snapshot.snapshotTime),
        // Stored as midnight UTC of the calendar date; read back with slice(0, 10).
        expiry: new Date(`${snapshot.expiry}T00:00:00.000Z`),
        legs: { create: legs },
      },
      include: { legs: true },
    });
    return this.present(strategy as NonNullable<StrategyWithLegs>);
  }

  async findAll(userId: string) {
    const list = await this.prisma.strategy.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      include: { legs: true },
    });
    return list.map((s) => this.present(s as NonNullable<StrategyWithLegs>));
  }

  private async load(id: string, userId: string) {
    const strategy = await this.prisma.strategy.findFirst({
      where: { id, userId },
      include: { legs: true },
    });
    if (!strategy) throw new NotFoundException("Strategy not found");
    return strategy as NonNullable<StrategyWithLegs>;
  }

  async findOne(id: string, userId: string) {
    return this.present(await this.load(id, userId));
  }

  async update(id: string, userId: string, dto: UpdateStrategyDto) {
    const existing = await this.load(id, userId);
    let legs: ReturnType<StrategiesService["priceLegs"]> | undefined;
    if (dto.legs) {
      if (!existing.snapshotId) throw new BadRequestException("Strategy has no chain snapshot");
      legs = this.priceLegs(await this.chains.findOwned(existing.snapshotId, userId), dto.legs);
    }
    const strategy = await this.prisma.strategy.update({
      where: { id },
      data: {
        ...(dto.name ? { name: dto.name.trim() } : {}),
        ...(legs ? { legs: { deleteMany: {}, create: legs } } : {}),
      },
      include: { legs: true },
    });
    return this.present(strategy as NonNullable<StrategyWithLegs>);
  }

  async remove(id: string, userId: string): Promise<{ id: string }> {
    await this.load(id, userId);
    await this.prisma.strategy.delete({ where: { id } });
    return { id };
  }

  /**
   * Builds a preset from the chain: ATM is the listed strike nearest the
   * snapshot spot and wings are whole strike steps away. Real LTPs only.
   */
  async preset(userId: string, preset: PresetName, snapshotId: string, lots = 1) {
    const snapshot = await this.chains.findOwned(snapshotId, userId);
    const legs = buildPresetLegs(
      preset,
      snapshot.spot,
      snapshot.rows.map((row) => row.strike),
      (strike, type) => OptionChainService.quote(snapshot.rows, strike, type)?.ltp,
      lots,
      snapshot.symbol,
    );
    return { preset, legs };
  }
}
