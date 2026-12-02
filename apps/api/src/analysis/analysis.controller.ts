import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { AnalysisService } from "./analysis.service";
import { AnalyzeDto } from "./dto/analyze.dto";

@Controller("analysis")
@UseGuards(JwtAuthGuard)
export class AnalysisController {
  constructor(private readonly analysis: AnalysisService) {}

  @Post("evaluate")
  evaluate(@Body() dto: AnalyzeDto, @CurrentUser() user: AuthenticatedUser) {
    return this.analysis.analyze(dto, user.id);
  }

  @Get("snapshots/:strategyId")
  snapshots(@Param("strategyId") strategyId: string, @CurrentUser() user: AuthenticatedUser) {
    return this.analysis.findByStrategy(strategyId, user.id);
  }
}
