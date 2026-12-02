import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateNested,
} from "class-validator";
import { DATE_ONLY, ISO_WITH_ZONE, ISO_WITH_ZONE_MESSAGE } from "../../common/iso-with-zone";

export class AnalyzeLegDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  symbol?: string;

  @IsNumber()
  @Min(0.0001)
  strike!: number;

  @IsIn(["CE", "PE"])
  type!: "CE" | "PE";

  @IsIn(["BUY", "SELL"])
  action!: "BUY" | "SELL";

  @IsInt()
  @Min(1)
  @Max(1000)
  lots!: number;

  @IsNumber()
  @Min(0)
  ltp!: number;
}

export class AnalyzeDto {
  @IsOptional()
  @IsString()
  strategyId?: string;

  @IsOptional()
  @IsString()
  snapshotId?: string;

  @IsNumber()
  @Min(0.0001)
  spot!: number;

  @IsInt()
  @Min(1)
  lotSize!: number;

  @Matches(ISO_WITH_ZONE, { message: ISO_WITH_ZONE_MESSAGE })
  snapshotTime!: string;

  @Matches(DATE_ONLY, { message: "expiry must be YYYY-MM-DD" })
  expiry!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => AnalyzeLegDto)
  legs!: AnalyzeLegDto[];
}
