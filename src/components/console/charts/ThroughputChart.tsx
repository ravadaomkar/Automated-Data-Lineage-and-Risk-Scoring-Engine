import { EmptyState } from "@/components/common/EmptyState";
import { Panel } from "@/components/console/Panel";
import { Sparkline } from "@/components/console/charts/Sparkline";

export function ThroughputChart({ throughput }: { throughput: number[] }) {
  return (
    <Panel title="Throughput" subtitle="tx/min · recent backend samples">
      {throughput.length < 2 ? <EmptyState message="Waiting for stream samples..." /> : <Sparkline points={throughput} />}
    </Panel>
  );
}
