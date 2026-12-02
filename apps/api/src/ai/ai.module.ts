import { Module } from "@nestjs/common";
import { AiController } from "./ai.controller";
import { AiService } from "./ai.service";
import { LlmAiProvider } from "./llm-ai.provider";
import { MockAiProvider } from "./mock-ai.provider";

@Module({
  controllers: [AiController],
  providers: [AiService, MockAiProvider, LlmAiProvider],
  exports: [AiService],
})
export class AiModule {}
