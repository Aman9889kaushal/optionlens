import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { AnalysisResult, AnalysisResultSchema } from "../mongo/schemas/analysis-result.schema";
import { AnalysisController } from "./analysis.controller";
import { AnalysisService } from "./analysis.service";

@Module({
  imports: [
    MongooseModule.forFeature([{ name: AnalysisResult.name, schema: AnalysisResultSchema }]),
  ],
  controllers: [AnalysisController],
  providers: [AnalysisService],
  exports: [AnalysisService],
})
export class AnalysisModule {}
