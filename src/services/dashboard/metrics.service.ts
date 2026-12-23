import { apiDownload, apiGet } from "@/services/api/client";
import { VerifyResponseSchema } from "@/schemas/lineage";
import { MetricsSchema } from "@/schemas/metrics";
import type { VerifyResponse } from "@/types/lineage";
import type { Metrics } from "@/types/metrics";

export async function getMetrics(): Promise<Metrics> {
  return apiGet("/metrics", MetricsSchema);
}

export async function verifyLineageChain(): Promise<VerifyResponse> {
  return apiGet("/lineage/verify", VerifyResponseSchema);
}

export async function downloadAttestation(): Promise<void> {
  return apiDownload("/attestation/export", "lineage-attestation.json");
}
