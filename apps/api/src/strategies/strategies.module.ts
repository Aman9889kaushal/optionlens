import { Module } from "@nestjs/common";
import { OptionChainModule } from "../option-chain/option-chain.module";
import { StrategiesController } from "./strategies.controller";
import { StrategiesService } from "./strategies.service";

@Module({
  imports: [OptionChainModule],
  controllers: [StrategiesController],
  providers: [StrategiesService],
  exports: [StrategiesService],
})
export class StrategiesModule {}
