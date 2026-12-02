import { Injectable } from "@nestjs/common";
import { LlmAiProvider } from "./llm-ai.provider";
import { MockAiProvider } from "./mock-ai.provider";
import type { ExplainRequest, ExplainService } from "./explain-service.interface";

import { selectProviderName } from "./provider-selection";

@Injectable()
export class AiService {
  private readonly provider: ExplainService;

  constructor(mock: MockAiProvider, llm: LlmAiProvider) {
    this.provider = selectProviderName() === "llm" ? llm : mock;
  }

  get providerName(): string {
    return this.provider.name;
  }

  explain(request: ExplainRequest): Promise<string> {
    return this.provider.explain(request);
  }
}
