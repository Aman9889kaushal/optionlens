import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";

/**
 * A leg as the user picks it: which contract, which side, how many lots.
 * The premium is NOT accepted from the client: the server reads the LTP for
 * this strike/type from the chain snapshot, so saved strategies always use
 * real chain prices. `id`, `symbol` and `ltp` are tolerated (the builder echoes
 * them back) but ignored.
 */
export class StrategyLegDto {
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

  @IsOptional()
  @IsNumber()
  ltp?: number;
}

export class CreateStrategyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  /** Chain snapshot the legs are priced from (MongoDB id). */
  @IsString()
  @IsNotEmpty()
  snapshotId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => StrategyLegDto)
  legs!: StrategyLegDto[];
}

export class UpdateStrategyDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => StrategyLegDto)
  legs?: StrategyLegDto[];
}
