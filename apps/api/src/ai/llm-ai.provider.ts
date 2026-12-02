import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios from "axios";
import { buildExplainPayload, inventedNumbers } from "./explain-payload";
import type { ExplainRequest, ExplainService } from "./explain-service.interface";
import { buildExplainPrompt } from "./prompt";

export const FORBIDDEN_PHRASES = [
  "you should",
  "i recommend",
  "we recommend",
  "guaranteed",
  "safe investment",
  "risk-free",
  "buy this",
  "sell this",
];

/**
 * OpenAI-compatible chat completions provider. Output is checked before it is
 * shown: advice language or any number not present in the input is rejected.
 */
@Injectable()
export class LlmAiProvider implements ExplainService {
  readonly name = "llm";
  private readonly logger = new Logger(LlmAiProvider.name);

  constructor(private readonly config: ConfigService) {}

  async explain(request: ExplainRequest): Promise<string> {
    const apiKey = this.config.get<string>("OPENAI_API_KEY");
    if (!apiKey) throw new ServiceUnavailableException("OPENAI_API_KEY is not configured");

    const baseUrl = this.config.get<string>("LLM_BASE_URL") || "https://api.openai.com/v1";
    const model = this.config.get<string>("LLM_MODEL") || "gpt-4o-mini";
    const payload = buildExplainPayload(request);

    let text: string;
    try {
      const response = await axios.post(
        `${baseUrl.replace(/\/$/, "")}/chat/completions`,
        {
          model,
          messages: [
            {
              role: "user",
              content: buildExplainPrompt(payload as unknown as Record<string, unknown>),
            },
          ],
          temperature: 0,
        },
        {
          headers: { Authorization: `Bearer ${apiKey}` },
          timeout: Number(this.config.get<string>("LLM_TIMEOUT_MS") ?? 20000),
        },
      );
      text = String(response.data?.choices?.[0]?.message?.content ?? "").trim();
    } catch (error) {
      throw new ServiceUnavailableException(`LLM provider failed: ${(error as Error).message}`);
    }

    if (text.length === 0) throw new ServiceUnavailableException("Model returned no text");
    const lower = text.toLowerCase();
    const advice = FORBIDDEN_PHRASES.find((phrase) => lower.includes(phrase));
    if (advice) {
      throw new ServiceUnavailableException(`Model output rejected: advice language ("${advice}")`);
    }
    const invented = inventedNumbers(text, payload);
    if (invented.length > 0) {
      this.logger.warn(`Rejected explanation with invented numbers: ${invented.join(", ")}`);
      throw new ServiceUnavailableException(
        `Model output rejected: it used numbers not in the input (${invented.slice(0, 5).join(", ")})`,
      );
    }
    return text;
  }
}
