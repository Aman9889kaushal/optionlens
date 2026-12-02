import { Injectable } from "@nestjs/common";
import { buildMockExplanation } from "./mock-explanation";
import type { ExplainRequest, ExplainService } from "./explain-service.interface";

@Injectable()
export class MockAiProvider implements ExplainService {
  readonly name = "mock";

  async explain(request: ExplainRequest): Promise<string> {
    return buildMockExplanation(request);
  }
}
