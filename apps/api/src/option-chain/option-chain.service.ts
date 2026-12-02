import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { timeToExpiryYears } from "@optionlens/engine";
import { isValidObjectId, Model } from "mongoose";
import {
  type ChainRow,
  OptionChainSnapshot,
  type OptionChainSnapshotDocument,
} from "../mongo/schemas/option-chain-snapshot.schema";
import { UploadChainDto } from "./dto/upload-chain.dto";
import { parseOptionChain } from "./option-chain.parser";

export type ChainSnapshot = OptionChainSnapshot & { _id: unknown; id?: string };

@Injectable()
export class OptionChainService {
  constructor(
    @InjectModel(OptionChainSnapshot.name)
    private readonly model: Model<OptionChainSnapshotDocument>,
  ) {}

  async upload(dto: UploadChainDto, file: Express.Multer.File, userId: string) {
    // Throws EngineInputError (-> 400) for a snapshot at/after 15:30 IST on expiry.
    timeToExpiryYears(dto.snapshotTime, dto.expiry);

    const { rows, errors } = parseOptionChain(file.buffer.toString("utf8"), dto.expiry);
    if (errors.length > 0) {
      throw new BadRequestException({
        message: `CSV validation failed on ${new Set(errors.map((e) => e.row)).size} row(s)`,
        errors,
      });
    }
    if (rows.length === 0) throw new BadRequestException("CSV contains no data rows");

    const snapshot = await this.model.create({
      symbol: dto.symbol.trim().toUpperCase(),
      expiry: dto.expiry,
      snapshotTime: new Date(dto.snapshotTime),
      spot: dto.spot,
      lotSize: dto.lotSize,
      uploadedBy: userId,
      fileName: file.originalname,
      rows,
    });

    return {
      id: snapshot.id as string,
      symbol: snapshot.symbol,
      expiry: snapshot.expiry,
      rowCount: rows.length,
      uploadedAt: snapshot.get("createdAt") as Date,
    };
  }

  /** Loads a snapshot that belongs to the user; anything else is a 404. */
  async findOwned(id: string, userId: string): Promise<ChainSnapshot> {
    if (!isValidObjectId(id)) throw new NotFoundException("Option chain snapshot not found");
    const snapshot = await this.model.findOne({ _id: id, uploadedBy: userId }).lean().exec();
    if (!snapshot) throw new NotFoundException("Option chain snapshot not found");
    return { ...snapshot, id: String(snapshot._id) } as ChainSnapshot;
  }

  async findByUser(userId: string) {
    const list = await this.model
      .find({ uploadedBy: userId })
      .sort({ createdAt: -1 })
      .limit(50)
      .select("-rows")
      .lean()
      .exec();
    return list.map((item) => ({ ...item, id: String(item._id) }));
  }

  static quote(rows: ChainRow[], strike: number, type: "CE" | "PE"): ChainRow | undefined {
    return rows.find((row) => row.strike === strike && row.type === type);
  }
}
