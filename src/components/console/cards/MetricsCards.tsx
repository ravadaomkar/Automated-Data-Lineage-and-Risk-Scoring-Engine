import { KpiCard } from "@/components/console/cards/KpiCard";
import { SlaGauge, TargetBar } from "@/components/console/cards/KpiGauges";
import { Sparkline } from "@/components/console/charts/Sparkline";
import { STREAM_CONFIG } from "@/config/app";
import { formatPercent } from "@/utils/percentage";
import type { Metrics } from "@/types/metrics";

export function MetricsCards({ metrics, sparkline }: { metrics: Metrics; sparkline: number[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
      <KpiCard title="Throughput" value={metrics.throughput.toLocaleString()} unit="tx/min" subtitle="ingested in last 60s" tone="primary">
        <Sparkline points={sparkline} />
      </KpiCard>
      <KpiCard title="SLA adherence" value={formatPercent(metrics.sla, 2)} subtitle={`eval under ${STREAM_CONFIG.LATENCY_SLO_MS.toLocaleString()}ms SLO`} tone="primary">
        <SlaGauge value={metrics.sla} />
      </KpiCard>
      <KpiCard title="Quarantine rate" value={formatPercent(metrics.errorRate, 2)} subtitle={`${metrics.quarantined.toLocaleString()} quarantined · avg risk ${metrics.avgRiskScore}`} tone="warn">
        <TargetBar value={metrics.errorRate} target={25} />
      </KpiCard>
      <KpiCard title="Eval latency" value={metrics.p99LatencyMs.toFixed(1)} unit="ms" subtitle={`p99 · block #${metrics.latestBlock.toLocaleString()}`} tone={metrics.chainValid ? "accent" : "warn"}>
        <TargetBar value={metrics.p99LatencyMs} target={500} />
      </KpiCard>
    </div>
  );
}
