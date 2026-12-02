import { Body, Controller, Post, UseGuards } from "@nestjs/common";
import type { WireEngineResult } from "@optionlens/engine";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { EvaluateStrategyDto } from "./dto/evaluate-strategy.dto";
import { PricingService } from "./pricing.service";

@Controller("pricing")
@UseGuards(JwtAuthGuard)
export class PricingController {
  constructor(private readonly pricing: PricingService) {}

  @Post("evaluate")
  evaluate(@Body() dto: EvaluateStrategyDto): WireEngineResult {
    return this.pricing.evaluate(dto);
  }
}
