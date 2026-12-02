import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import {
  OptionChainSnapshot,
  OptionChainSnapshotSchema,
} from "../mongo/schemas/option-chain-snapshot.schema";
import { DemoSeedService } from "./demo-seed.service";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OptionChainSnapshot.name, schema: OptionChainSnapshotSchema },
    ]),
  ],
  providers: [DemoSeedService],
})
export class DemoModule {}
