import type { z } from "zod";
import type { MetricsSchema, RegionCountItemSchema, RuleLoadItemSchema } from "@/schemas/metrics";

export type RuleLoadItem = z.infer<typeof RuleLoadItemSchema>;
export type RegionCountItem = z.infer<typeof RegionCountItemSchema>;
export type Metrics = z.infer<typeof MetricsSchema>;
