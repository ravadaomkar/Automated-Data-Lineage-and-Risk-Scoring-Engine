import { EmptyState } from "@/components/common/EmptyState";
import { Loading } from "@/components/common/Loading";
import type { LineageResponse, VerifyResponse } from "@/types/lineage";
import type { RegionCountItem, RuleLoadItem } from "@/types/metrics";
import type { Transaction } from "@/types/transaction";

const shortHash = (v: string) => (v.length <= 24 ? v : `${v.slice(0, 15)}…${v.slice(-6)}`);

export function QuarantineList({ transactions, onSelect }: { transactions: Transaction[]; onSelect: (id: string) => void }) {
  if (transactions.length === 0) return <EmptyState message="No records isolated in the current view." />;
  return (
    <ul className="space-y-3 font-mono text-xs">
      {transactions.map((t) => (
        <li key={t.id} onClick={() => onSelect(t.id)} className="cursor-pointer rounded-md border border-destructive/30 bg-destructive/5 p-3 hover:bg-destructive/10">
          <div className="flex items-center justify-between">
            <span>{t.id}</span>
            <span className="text-[10px] uppercase tracking-widest text-destructive">{t.rule} · risk {t.riskScore}</span>
          </div>
          <div className="mt-1 text-muted-foreground">{t.reason ?? "rule threshold exceeded"}</div>
          <div className="mt-2 flex items-center justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
            <span>routed → quarantine</span>
            <span>{t.t}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function LineageBlock({ lineage, loading, verifyResult }: { lineage: LineageResponse | null; loading: boolean; verifyResult: VerifyResponse | null }) {
  if (loading) return <Loading label="Loading SHA-256 lineage..." />;
  if (!lineage) return <EmptyState message="Select a transaction row to inspect its SHA-256 stage chain." />;
  return (
    <div className="font-mono text-xs">
      <div className="flex items-center justify-between text-[10px] uppercase tracking-widest text-muted-foreground">
        <span>{lineage.transaction.id} · block #{lineage.transaction.blockNumber.toLocaleString()}</span>
        <span className={lineage.verified ? "text-primary" : "text-destructive"}>{lineage.verified ? "✓ verified" : "✕ mismatch"}</span>
      </div>
      <ol className="mt-3 space-y-2">
        {lineage.events.map((e) => (
          <li key={e.seq} className="space-y-0.5">
            <div className="flex items-center gap-3">
              <span className="w-4 text-muted-foreground">{String(e.seq).padStart(2, "0")}</span>
              <span className="flex-1 truncate">{e.stage}</span>
              <span className="text-primary">{e.durationMs.toFixed(2)}ms</span>
            </div>
            <div className="truncate pl-7 text-[10px] text-muted-foreground" title={e.eventHash}>
              {shortHash(e.eventHash)} · {e.details}
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3 truncate border-t border-border pt-2 text-[10px] text-muted-foreground" title={lineage.transaction.hash}>
        tx hash: {shortHash(lineage.transaction.hash)}
      </div>
      {verifyResult && (
        <div className={"mt-2 rounded border px-2.5 py-1.5 text-[10px] " + (verifyResult.chainValid ? "border-primary/30 bg-primary/10 text-primary" : "border-destructive/40 bg-destructive/10 text-destructive")}>
          {verifyResult.chainValid
            ? `Full ledger verified: ${verifyResult.checkedTransactions} blocks, ${verifyResult.checkedEvents} events.`
            : `Integrity break detected at ${verifyResult.brokenAt ?? "unknown"}.`}
        </div>
      )}
    </div>
  );
}

export function RulePackLoad({ rows }: { rows: RuleLoadItem[] }) {
  if (rows.length === 0) return <EmptyState message="No rule evaluations recorded yet." />;
  return (
    <ul className="space-y-3 font-mono text-xs">
      {rows.map((r) => (
        <li key={r.rule}>
          <div className="flex justify-between text-muted-foreground">
            <span>{r.rule}</span>
            <span>{r.count} ({r.quarantined} quar · {r.sharePct}%)</span>
          </div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.sharePct)}%`, background: "var(--gradient-signal)" }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function RegionDistribution({ rows }: { rows: RegionCountItem[] }) {
  if (rows.length === 0) return <EmptyState message="No regional metrics yet." />;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="space-y-3 font-mono text-xs">
      {rows.map((r) => (
        <li key={r.region}>
          <div className="flex justify-between text-muted-foreground"><span>{r.region}</span><span>{r.count}</span></div>
          <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SessionTotals({ processed, passed, quarantined }: { processed: number; passed: number; quarantined: number }) {
  return (
    <dl className="grid grid-cols-3 gap-4 font-mono">
      <div><dt className="text-[10px] uppercase tracking-widest text-muted-foreground">Processed</dt><dd className="mt-2 text-2xl tracking-tighter">{processed.toLocaleString()}</dd></div>
      <div><dt className="text-[10px] uppercase tracking-widest text-muted-foreground">Passed</dt><dd className="mt-2 text-2xl tracking-tighter text-primary">{passed.toLocaleString()}</dd></div>
      <div><dt className="text-[10px] uppercase tracking-widest text-muted-foreground">Quarantined</dt><dd className="mt-2 text-2xl tracking-tighter text-destructive">{quarantined.toLocaleString()}</dd></div>
    </dl>
  );
}
