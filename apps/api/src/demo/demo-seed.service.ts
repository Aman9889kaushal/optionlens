import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectModel } from "@nestjs/mongoose";
import * as bcrypt from "bcryptjs";
import { Model } from "mongoose";
import {
  OptionChainSnapshot,
  type OptionChainSnapshotDocument,
} from "../mongo/schemas/option-chain-snapshot.schema";
import { parseOptionChain } from "../option-chain/option-chain.parser";
import { PrismaService } from "../prisma/prisma.service";

/** Form values the bundled sample chain was generated with (scripts/generate-sample-chain.ts). */
export const SAMPLE_CHAIN = {
  symbol: "NIFTY",
  spot: 24000,
  lotSize: 75,
  snapshotTime: "2026-12-01T09:20:00+05:30",
  expiry: "2026-12-29",
};

/**
 * Creates the demo login (DEMO_EMAIL / DEMO_PASSWORD) and gives it the sample
 * chain, so reviewers can try the app straight after `docker compose up`.
 * Idempotent; disabled when DEMO_EMAIL is empty.
 */
@Injectable()
export class DemoSeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DemoSeedService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    @InjectModel(OptionChainSnapshot.name)
    private readonly chains: Model<OptionChainSnapshotDocument>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const email = (this.config.get<string>("DEMO_EMAIL") ?? "").trim().toLowerCase();
    const password = this.config.get<string>("DEMO_PASSWORD") ?? "";
    if (!email || password.length < 8) return;

    try {
      let user = await this.prisma.user.findUnique({ where: { email } });
      if (!user) {
        user = await this.prisma.user.create({
          data: { email, passwordHash: await bcrypt.hash(password, 12) },
        });
        this.logger.log(`Demo user created: ${email}`);
      }

      const hasChain = await this.chains.exists({ uploadedBy: user.id });
      if (hasChain) return;

      const csvPath = [
        join(process.cwd(), "apps/api/seed/sample-option-chain.csv"),
        join(process.cwd(), "seed/sample-option-chain.csv"),
        join(__dirname, "../../seed/sample-option-chain.csv"),
      ].find((path) => existsSync(path));
      if (!csvPath) {
        this.logger.warn("Sample chain CSV not found; demo user has no chain");
        return;
      }
      const { rows, errors } = parseOptionChain(readFileSync(csvPath, "utf8"), SAMPLE_CHAIN.expiry);
      if (errors.length > 0) throw new Error(`Sample chain invalid: ${errors[0]?.reason}`);

      await this.chains.create({
        ...SAMPLE_CHAIN,
        snapshotTime: new Date(SAMPLE_CHAIN.snapshotTime),
        uploadedBy: user.id,
        fileName: "sample-option-chain.csv",
        rows,
      });
      this.logger.log(`Sample chain (${rows.length} rows) loaded for ${email}`);
    } catch (error) {
      // Seeding must never stop the API from starting.
      this.logger.error(`Demo seed failed: ${(error as Error).message}`);
    }
  }
}
