import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpException,
  Post,
  UseGuards,
} from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { AiService } from "./ai.service";
import { ExplainDto } from "./dto/explain.dto";

@Controller("ai")
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get("provider")
  provider() {
    return { provider: this.ai.providerName };
  }

  @Post("explain")
  async explain(@Body() dto: ExplainDto) {
    try {
      return { provider: this.ai.providerName, explanation: await this.ai.explain(dto) };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new BadRequestException(`Cannot explain this result: ${(error as Error).message}`);
    }
  }
}
