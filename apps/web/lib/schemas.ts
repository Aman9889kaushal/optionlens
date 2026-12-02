import { z } from "zod";

export const credentialsSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const uploadSchema = z.object({
  symbol: z.string().min(1, "Symbol is required"),
  expiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  spot: z.coerce.number().positive("Spot must be positive"),
  lotSize: z.coerce.number().int().positive("Lot size must be a positive integer"),
  snapshotTime: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, "Snapshot time (IST) is required"),
});

export const legSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  strike: z.coerce.number().positive(),
  type: z.enum(["CE", "PE"]),
  action: z.enum(["BUY", "SELL"]),
  lots: z.coerce.number().int().positive(),
  ltp: z.coerce.number().nonnegative(),
});

export const analyzeSchema = z.object({
  spot: z.coerce.number().positive(),
  lotSize: z.coerce.number().int().positive(),
  snapshotTime: z.string().min(1),
  expiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  legs: z.array(legSchema).min(1).max(4),
});

export type CredentialsInput = z.infer<typeof credentialsSchema>;
export type UploadInput = z.infer<typeof uploadSchema>;
export type LegInput = z.infer<typeof legSchema>;
