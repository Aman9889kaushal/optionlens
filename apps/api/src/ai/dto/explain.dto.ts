import { IsObject } from "class-validator";

/** `input`: spot, lotSize, expiry (+symbol). `result`: the wire engine result. */
export class ExplainDto {
  @IsObject()
  input!: Record<string, unknown>;

  @IsObject()
  result!: Record<string, unknown>;
}
