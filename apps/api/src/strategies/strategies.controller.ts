import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { PRESET_NAMES, type PresetName } from "@optionlens/engine";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { CreateStrategyDto, UpdateStrategyDto } from "./dto/strategy.dto";
import { StrategiesService } from "./strategies.service";

@Controller("strategies")
@UseGuards(JwtAuthGuard)
export class StrategiesController {
  constructor(private readonly strategies: StrategiesService) {}

  @Post()
  create(@Body() dto: CreateStrategyDto, @CurrentUser() user: AuthenticatedUser) {
    return this.strategies.create(user.id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.strategies.findAll(user.id);
  }

  @Get("presets/:preset")
  preset(
    @Param("preset") preset: string,
    @Query("snapshotId") snapshotId: string,
    @Query("lots") lots: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!PRESET_NAMES.includes(preset as PresetName)) {
      throw new BadRequestException(`Unknown preset: ${preset}`);
    }
    if (!snapshotId) throw new BadRequestException("snapshotId is required");
    const lotCount = lots ? Number(lots) : 1;
    if (!Number.isInteger(lotCount) || lotCount < 1) {
      throw new BadRequestException("lots must be a positive integer");
    }
    return this.strategies.preset(user.id, preset as PresetName, snapshotId, lotCount);
  }

  @Get(":id")
  get(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.strategies.findOne(id, user.id);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() dto: UpdateStrategyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.strategies.update(id, user.id, dto);
  }

  @Delete(":id")
  remove(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.strategies.remove(id, user.id);
  }
}
