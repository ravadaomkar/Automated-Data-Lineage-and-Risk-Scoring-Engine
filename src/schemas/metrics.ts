import { z } from "zod";

export const RuleLoadItemSchema = z.object({
  rule: z.string(),
  count: z.number(),
  quarantined: z.number(),
  sharePct: z.number(),
});

export const RegionCountItemSchema = z.object({
  region: z.string(),
  count: z.number(),
});

export const MetricsSchema = z.object({
  throughput: z.number(),
  processed: z.number(),
  passed: z.number(),
  quarantined: z.number(),
  errorRate: z.number(),
  sla: z.number(),
  p99LatencyMs: z.number(),
  avgRiskScore: z.number(),
  latestBlock: z.number(),
  chainValid: z.boolean(),
  ruleLoad: z.array(RuleLoadItemSchema),
  regionDistribution: z.array(RegionCountItemSchema),
});
