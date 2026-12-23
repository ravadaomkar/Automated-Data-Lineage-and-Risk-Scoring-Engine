import { z } from "zod";
import { TransactionSchema } from "./transaction";

export const LineageEventSchema = z.object({
  seq: z.number(),
  stage: z.string(),
  durationMs: z.number(),
  payloadHash: z.string(),
  prevEventHash: z.string(),
  eventHash: z.string(),
  details: z.string(),
  createdAt: z.string(),
});

export const LineageResponseSchema = z.object({
  transaction: TransactionSchema,
  events: z.array(LineageEventSchema),
  verified: z.boolean(),
});

export const VerifyResponseSchema = z.object({
  chainValid: z.boolean(),
  checkedTransactions: z.number(),
  checkedEvents: z.number(),
  headHash: z.string(),
  brokenAt: z.string().nullable().optional(),
});
