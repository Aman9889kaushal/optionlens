import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import {
  OptionChainSnapshot,
  OptionChainSnapshotSchema,
} from "../mongo/schemas/option-chain-snapshot.schema";
import { OptionChainController } from "./option-chain.controller";
import { OptionChainService } from "./option-chain.service";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OptionChainSnapshot.name, schema: OptionChainSnapshotSchema },
    ]),
  ],
  controllers: [OptionChainController],
  providers: [OptionChainService],
  exports: [OptionChainService],
})
export class OptionChainModule {}
