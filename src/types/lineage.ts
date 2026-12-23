import type { z } from "zod";
import type { LineageEventSchema, LineageResponseSchema, VerifyResponseSchema } from "@/schemas/lineage";

export type LineageEvent = z.infer<typeof LineageEventSchema>;
export type LineageResponse = z.infer<typeof LineageResponseSchema>;
export type VerifyResponse = z.infer<typeof VerifyResponseSchema>;
