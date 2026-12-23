import { useCallback, useState } from "react";
import { downloadAttestation, getMetrics, verifyLineageChain } from "@/services/dashboard/metrics.service";
import type { VerifyResponse } from "@/types/lineage";
import type { Metrics } from "@/types/metrics";

const EMPTY_METRICS: Metrics = {
  throughput: 0,
  processed: 0,
  passed: 0,
  quarantined: 0,
  errorRate: 0,
  sla: 100,
  p99LatencyMs: 0,
  avgRiskScore: 0,
  latestBlock: 0,
  chainValid: true,
  ruleLoad: [],
  regionDistribution: [],
};

export function useDashboard() {
  const [metrics, setMetrics] = useState<Metrics>(EMPTY_METRICS);
  const [verifyResult, setVerifyResult] = useState<VerifyResponse | null>(null);
  const [verifying, setVerifying] = useState(false);

  const refreshMetrics = useCallback(async () => {
    const next = await getMetrics();
    setMetrics(next);
    return next;
  }, []);

  const verifyChain = useCallback(async () => {
    setVerifying(true);
    try {
      const result = await verifyLineageChain();
      setVerifyResult(result);
      return result;
    } finally {
      setVerifying(false);
    }
  }, []);

  const exportAttestation = useCallback(async () => {
    await downloadAttestation();
  }, []);

  return { metrics, setMetrics, refreshMetrics, verifyResult, verifying, verifyChain, exportAttestation };
}
