import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AiModule } from "./ai/ai.module";
import { AnalysisModule } from "./analysis/analysis.module";
import { AuthModule } from "./auth/auth.module";
import { DemoModule } from "./demo/demo.module";
import { HealthModule } from "./health/health.module";
import { MongoModule } from "./mongo/mongo.module";
import { OptionChainModule } from "./option-chain/option-chain.module";
import { PricingModule } from "./pricing/pricing.module";
import { PrismaModule } from "./prisma/prisma.module";
import { StrategiesModule } from "./strategies/strategies.module";
import { UsersModule } from "./users/users.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env", "../../.env"],
      cache: true,
    }),
    PrismaModule,
    MongoModule,
    HealthModule,
    AuthModule,
    UsersModule,
    OptionChainModule,
    StrategiesModule,
    PricingModule,
    AnalysisModule,
    AiModule,
    DemoModule,
  ],
})
export class AppModule {}
