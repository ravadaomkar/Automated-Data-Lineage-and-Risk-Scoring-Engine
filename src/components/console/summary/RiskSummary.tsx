import { Panel } from "@/components/console/Panel";
import { formatPercent, ratioToPercent } from "@/utils/percentage";
import type { Metrics } from "@/types/metrics";

export function RiskSummary({ metrics }: { metrics: Metrics }) {
  const passRate = ratioToPercent(metrics.passed, metrics.processed, 100);
  const failRate = ratioToPercent(metrics.quarantined, metrics.processed, 0);
  const rows: { label: string; value: string; tone?: "primary" | "destructive" }[] = [
    { label: "Pass rate", value: formatPercent(passRate), tone: "primary" },
    { label: "Quarantine rate", value: formatPercent(failRate), tone: "destructive" },
    { label: "Avg risk score", value: `${metrics.avgRiskScore.toFixed(1)} / 100` },
    { label: "Ledger integrity", value: metrics.chainValid ? "Verified" : "Broken", tone: metrics.chainValid ? "primary" : "destructive" },
    { label: "Latest block", value: `#${metrics.latestBlock.toLocaleString()}` },
  ];
  return (
    <Panel title="Risk summary" subtitle="computed from database ledger">
      <dl className="space-y-3 font-mono text-xs">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className={r.tone === "primary" ? "text-primary" : r.tone === "destructive" ? "text-destructive" : "text-foreground"}>{r.value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
