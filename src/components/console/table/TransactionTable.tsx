import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Panel } from "@/components/console/Panel";
import { REGIONS } from "@/constants/regions";
import type { TransactionQuery } from "@/services/transactions/transaction.service";
import { formatUsd } from "@/utils/currency";
import type { Transaction } from "@/types/transaction";

type Props = {
  transactions: Transaction[];
  selectedTxId: string | null;
  onSelect: (txId: string) => void;
  filters: TransactionQuery;
  onFilterChange: (next: TransactionQuery) => void;
};

export function TransactionTable({ transactions, selectedTxId, onSelect, filters, onFilterChange }: Props) {
  return (
    <Panel title="Ingestion stream" subtitle="persisted in database · click a row to inspect lineage">
      <div className="mb-4 flex flex-wrap items-center gap-2 font-mono text-xs">
        {(["ALL", "PASS", "QUAR"] as const).map((status) => (
          <button
            key={status}
            onClick={() => onFilterChange({ ...filters, status })}
            className={
              "rounded-md border px-2.5 py-1 text-[10px] uppercase tracking-widest transition " +
              ((filters.status ?? "ALL") === status
                ? "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-background text-muted-foreground hover:text-foreground")
            }
          >
            {status}
          </button>
        ))}
        <select
          value={filters.region ?? "ALL"}
          onChange={(e) => onFilterChange({ ...filters, region: e.target.value })}
          className="ml-auto rounded-md border border-border bg-background px-2.5 py-1 text-xs text-foreground"
        >
          <option value="ALL">All regions</option>
          {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      {transactions.length === 0 ? (
        <EmptyState message="No transactions match the current filter." />
      ) : (
        <div className="max-h-[520px] overflow-x-auto overflow-y-auto">
          <table className="w-full font-mono text-xs">
            <thead className="sticky top-0 bg-card text-[10px] uppercase tracking-widest text-muted-foreground">
              <tr className="border-b border-border">
                <th className="py-2 pr-3 text-left font-normal">time</th>
                <th className="py-2 pr-3 text-left font-normal">txn</th>
                <th className="py-2 pr-3 text-right font-normal">amount</th>
                <th className="py-2 pr-3 text-left font-normal">rule</th>
                <th className="py-2 pr-3 text-left font-normal">region</th>
                <th className="py-2 pr-3 text-right font-normal">risk</th>
                <th className="py-2 pr-1 text-right font-normal">state</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr
                  key={t.id}
                  onClick={() => onSelect(t.id)}
                  className={"cursor-pointer border-b border-border/40 transition " + (t.id === selectedTxId ? "bg-primary/10" : "hover:bg-secondary/40")}
                >
                  <td className="py-2 pr-3 text-muted-foreground">{t.t}</td>
                  <td className="py-2 pr-3">{t.id}</td>
                  <td className="py-2 pr-3 text-right">{formatUsd(t.amt)}</td>
                  <td className="py-2 pr-3 text-muted-foreground">{t.rule}</td>
                  <td className="py-2 pr-3 text-muted-foreground">{t.region}</td>
                  <td className="py-2 pr-3 text-right text-muted-foreground">{t.riskScore}</td>
                  <td className="py-2 pr-1 text-right"><StatusBadge status={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
