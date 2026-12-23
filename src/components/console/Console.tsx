import { useState } from "react";
import { Loading } from "@/components/common/Loading";
import { MetricsCards } from "@/components/console/cards/MetricsCards";
import { ThroughputChart } from "@/components/console/charts/ThroughputChart";
import { LineageBlock, QuarantineList, RegionDistribution, RulePackLoad, SessionTotals } from "@/components/console/DetailPanels";
import { ConsoleHeader } from "@/components/console/header/ConsoleHeader";
import { IngestModal } from "@/components/console/IngestModal";
import { Panel } from "@/components/console/Panel";
import { RiskSummary } from "@/components/console/summary/RiskSummary";
import { TransactionTable } from "@/components/console/table/TransactionTable";
import { PageContainer } from "@/components/layout/PageContainer";
import { useDashboard } from "@/hooks/useDashboard";
import { useTransactions } from "@/hooks/useTransactions";

export function Console() {
  const [ingestOpen, setIngestOpen] = useState(false);
  const { metrics, setMetrics, refreshMetrics, verifyResult, verifying, verifyChain, exportAttestation } = useDashboard();
  const {
    transactions, sparkline, paused, wsStatus, loading, error, filters, setFilters,
    selectedTxId, setSelectedTxId, lineage, lineageLoading, togglePaused, refresh, submitTransaction, simulateOne,
  } = useTransactions({ onMetricsUpdate: setMetrics, refreshMetrics });

  const quarantined = transactions.filter((t) => t.status === "QUAR").slice(0, 6);

  return (
    <PageContainer>
      <ConsoleHeader
        paused={paused} wsStatus={wsStatus} verifying={verifying} onPause={togglePaused}
        onRefresh={() => void refresh()} onSimulate={() => void simulateOne()}
        onOpenIngest={() => setIngestOpen(true)} onVerify={() => void verifyChain()} onExport={() => void exportAttestation()}
      />
      <div className="mx-auto max-w-[1600px] px-6 py-8">
        {error && <div className="mb-6 rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 font-mono text-xs text-destructive">Backend error: {error}</div>}
        <MetricsCards metrics={metrics} sparkline={sparkline} />
        {loading ? (
          <div className="mt-6 rounded-xl border border-border bg-card p-6"><Loading label="Fetching persisted ledger from FastAPI..." /></div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
            <TransactionTable transactions={transactions} selectedTxId={selectedTxId} onSelect={setSelectedTxId} filters={filters} onFilterChange={setFilters} />
            <div className="grid gap-4">
              <Panel title="Quarantine ledger" subtitle="risk score ≥ 60 · click to inspect"><QuarantineList transactions={quarantined} onSelect={setSelectedTxId} /></Panel>
              <Panel title="Lineage anchor" subtitle="sha256 chained stage events"><LineageBlock lineage={lineage} loading={lineageLoading} verifyResult={verifyResult} /></Panel>
            </div>
          </div>
        )}
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <ThroughputChart throughput={sparkline} />
          <Panel title="Region distribution" subtitle="total persisted records"><RegionDistribution rows={metrics.regionDistribution} /></Panel>
          <RiskSummary metrics={metrics} />
        </div>
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <Panel title="Rule pack load" subtitle="7 active compliance evaluators"><RulePackLoad rows={metrics.ruleLoad} /></Panel>
          <Panel title="Ledger totals" subtitle="persisted in database"><SessionTotals processed={metrics.processed} passed={metrics.passed} quarantined={metrics.quarantined} /></Panel>
        </div>
      </div>
      <IngestModal open={ingestOpen} onClose={() => setIngestOpen(false)} onSubmit={async (input) => { await submitTransaction(input); }} />
    </PageContainer>
  );
}
