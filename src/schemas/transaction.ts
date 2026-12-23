import { z } from "zod";

export const TransactionStatusSchema = z.enum(["PASS", "QUAR"]);

export const TransactionSchema = z.object({
  id: z.string(),
  t: z.string(),
  amt: z.number(),
  rule: z.string(),
  region: z.string(),
  status: TransactionStatusSchema,
  riskScore: z.number(),
  reason: z.string().nullable().optional(),
  hash: z.string(),
  prevHash: z.string(),
  blockNumber: z.number(),
  evalMs: z.number(),
  createdAt: z.string(),
  sourceSystem: z.string().optional(),
});

export const TransactionResponseSchema = z.object({
  transactions: z.array(TransactionSchema),
  total: z.number(),
});

export const TransactionCreateSchema = z.object({
  amt: z.number().positive(),
  rule: z.enum(["SOX-402", "SOX-404", "AML-33", "MiFID-II", "FINRA-4511", "Basel-III", "IFRS-9"]),
  region: z.enum(["us-east-1", "us-west-2", "eu-west-1", "ap-south-1"]),
  missing_kyc: z.boolean().default(false),
  sanction_match: z.boolean().default(false),
  currency_mismatch: z.boolean().default(false),
  duplicate_ref: z.string().max(64).optional(),
  source_system: z.string().max(64).default("manual.console"),
});
