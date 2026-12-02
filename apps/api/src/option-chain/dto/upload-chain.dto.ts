import { Type } from "class-transformer";
import { IsInt, IsNotEmpty, IsNumber, IsString, Matches, Min } from "class-validator";
import { DATE_ONLY, ISO_WITH_ZONE, ISO_WITH_ZONE_MESSAGE } from "../../common/iso-with-zone";

/**
 * Sent as multipart/form-data, so every field arrives as a string. @Type()
 * converts the numeric ones before validation; without it @IsNumber() rejects
 * "24000" and every upload fails.
 */
export class UploadChainDto {
  @IsString()
  @IsNotEmpty()
  symbol!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0.0001)
  spot!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  lotSize!: number;

  @Matches(ISO_WITH_ZONE, { message: ISO_WITH_ZONE_MESSAGE })
  snapshotTime!: string;

  @Matches(DATE_ONLY, { message: "expiry must be YYYY-MM-DD" })
  expiry!: string;
}
