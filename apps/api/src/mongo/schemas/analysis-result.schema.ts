import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";

export type AnalysisResultDocument = HydratedDocument<AnalysisResult>;

@Schema({ collection: "analysis_result_snapshots", timestamps: true })
export class AnalysisResult {
  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true })
  strategyId!: string;

  @Prop()
  snapshotId?: string;

  @Prop({ type: Object, required: true })
  input!: Record<string, unknown>;

  @Prop({ type: Object, required: true })
  result!: Record<string, unknown>;
}

export const AnalysisResultSchema = SchemaFactory.createForClass(AnalysisResult);
AnalysisResultSchema.index({ userId: 1, createdAt: -1 });
