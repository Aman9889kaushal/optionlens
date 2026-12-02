import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { CurrentUser } from "../auth/decorators/current-user.decorator";
import type { AuthenticatedUser } from "../auth/jwt.strategy";
import { UploadChainDto } from "./dto/upload-chain.dto";
import { OptionChainService } from "./option-chain.service";

@Controller("option-chain")
@UseGuards(JwtAuthGuard)
export class OptionChainController {
  constructor(private readonly chains: OptionChainService) {}

  @Post("upload")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: 2 * 1024 * 1024 },
      fileFilter: (_request, file, callback) => {
        const allowed = /\.(csv|txt)$/i.test(file.originalname);
        callback(allowed ? null : new BadRequestException("Only CSV files are accepted"), allowed);
      },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: UploadChainDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    if (!file) throw new BadRequestException("A CSV file is required");
    return this.chains.upload(dto, file, user.id);
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.chains.findByUser(user.id);
  }

  @Get(":id")
  get(@Param("id") id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.chains.findOwned(id, user.id);
  }
}
