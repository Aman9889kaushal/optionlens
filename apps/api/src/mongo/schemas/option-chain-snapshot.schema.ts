import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

export type OptionChainSnapshotDocument = HydratedDocument<OptionChainSnapshot>;

export interface ChainRow {
  symbol: string;
  expiry: string;
  strike: number;
  type: "CE" | "PE";
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
}

@Schema({ collection: "option_chain_snapshots", timestamps: true })
export class OptionChainSnapshot {
  @Prop({ required: true, index: true })
  symbol!: string;

  @Prop({ required: true })
  expiry!: string;

  @Prop({ required: true })
  snapshotTime!: Date;

  @Prop({ required: true })
  spot!: number;

  @Prop({ required: true })
  lotSize!: number;

  @Prop({ required: true })
  uploadedBy!: string;

  @Prop({ required: true })
  fileName!: string;

  @Prop({ type: Object, required: true })
  rows!: ChainRow[];
}

export const OptionChainSnapshotSchema = SchemaFactory.createForClass(OptionChainSnapshot);
OptionChainSnapshotSchema.index({ uploadedBy: 1, createdAt: -1 });
