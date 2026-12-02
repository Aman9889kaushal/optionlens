import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { MongooseModule } from "@nestjs/mongoose";
import {
  OptionChainSnapshot,
  OptionChainSnapshotSchema,
} from "./schemas/option-chain-snapshot.schema";

@Module({
  imports: [
    MongooseModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>("MONGODB_URI"),
      }),
    }),
    MongooseModule.forFeature([
      { name: OptionChainSnapshot.name, schema: OptionChainSnapshotSchema },
    ]),
  ],
})
export class MongoModule {}
