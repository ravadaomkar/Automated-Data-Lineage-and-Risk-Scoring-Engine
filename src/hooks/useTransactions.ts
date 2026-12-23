import { useCallback, useEffect, useState } from "react";
import { STREAM_CONFIG } from "@/config/app";
import { useWebSocket } from "@/hooks/useWebSocket";
import { MetricsSchema } from "@/schemas/metrics";
import { TransactionSchema } from "@/schemas/transaction";
import {
  createTransaction,
  getTransactionLineage,
  getTransactions,
  simulateBatch,
  type TransactionQuery,
} from "@/services/transactions/transaction.service";
import type { LineageResponse } from "@/types/lineage";
import type { Metrics } from "@/types/metrics";
import type { Transaction, TransactionCreateInput } from "@/types/transaction";

const { VISIBLE_LIMIT, SPARKLINE_LENGTH, POLL_FALLBACK_MS } = STREAM_CONFIG;

export function useTransactions({
  onMetricsUpdate,
  refreshMetrics,
}: {
  onMetricsUpdate: (metrics: Metrics) => void;
  refreshMetrics: () => Promise<Metrics>;
}) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [sparkline, setSparkline] = useState<number[]>([]);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<TransactionQuery>({ limit: VISIBLE_LIMIT, status: "ALL", region: "ALL" });
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [lineage, setLineage] = useState<LineageResponse | null>(null);
  const [lineageLoading, setLineageLoading] = useState(false);

  const pushSparkline = useCallback((v: number) => {
    setSparkline((prev) => [...prev, v].slice(-SPARKLINE_LENGTH));
  }, []);

  const mergeTransaction = useCallback(
    (incoming: Transaction) => {
      if (filters.status && filters.status !== "ALL" && incoming.status !== filters.status) return;
      if (filters.region && filters.region !== "ALL" && incoming.region !== filters.region) return;
      setTransactions((prev) => (prev.some((r) => r.id === incoming.id) ? prev : [incoming, ...prev].slice(0, VISIBLE_LIMIT)));
    },
    [filters.region, filters.status],
  );

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [txRes, mRes] = await Promise.all([getTransactions(filters), refreshMetrics()]);
      setTransactions(txRes.transactions);
      pushSparkline(mRes.throughput);
      if (txRes.transactions.length > 0 && !selectedTxId) {
        setSelectedTxId(txRes.transactions[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to reach FastAPI backend");
    } finally {
      setLoading(false);
    }
  }, [filters, pushSparkline, refreshMetrics, selectedTxId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (!selectedTxId) return;
    let cancelled = false;
    setLineageLoading(true);
    getTransactionLineage(selectedTxId)
      .then((res) => !cancelled && setLineage(res))
      .catch(() => !cancelled && setLineage(null))
      .finally(() => !cancelled && setLineageLoading(false));
    return () => {
      cancelled = true;
    };
  }, [selectedTxId]);

  const handleWsMessage = useCallback(
    (raw: unknown) => {
      if (!raw || typeof raw !== "object") return;
      const msg = raw as { type?: string; transaction?: unknown; metrics?: unknown };
      if (msg.metrics) {
        const pm = MetricsSchema.safeParse(msg.metrics);
        if (pm.success) {
          onMetricsUpdate(pm.data);
          pushSparkline(pm.data.throughput);
        }
      }
      if (msg.type === "transaction" && msg.transaction) {
        const pt = TransactionSchema.safeParse(msg.transaction);
        if (pt.success) {
          mergeTransaction(pt.data);
          setError(null);
        }
      }
    },
    [mergeTransaction, onMetricsUpdate, pushSparkline],
  );

  const { status: wsStatus, sendJson } = useWebSocket({ onMessage: handleWsMessage });

  useEffect(() => {
    if (wsStatus === "open") sendJson({ action: paused ? "pause" : "resume" });
  }, [paused, sendJson, wsStatus]);

  useEffect(() => {
    if (wsStatus === "open" || paused) return;
    const id = window.setInterval(() => void refresh(), POLL_FALLBACK_MS);
    return () => window.clearInterval(id);
  }, [paused, refresh, wsStatus]);

  const submitTransaction = useCallback(
    async (input: TransactionCreateInput) => {
      const created = await createTransaction(input);
      mergeTransaction(created);
      setSelectedTxId(created.id);
      const next = await refreshMetrics();
      pushSparkline(next.throughput);
      return created;
    },
    [mergeTransaction, pushSparkline, refreshMetrics],
  );

  const simulateOne = useCallback(async () => {
    const res = await simulateBatch(1);
    if (res.transactions[0]) {
      mergeTransaction(res.transactions[0]);
      setSelectedTxId(res.transactions[0].id);
    }
    const next = await refreshMetrics();
    pushSparkline(next.throughput);
  }, [mergeTransaction, pushSparkline, refreshMetrics]);

  return {
    transactions,
    sparkline,
    paused,
    wsStatus,
    loading,
    error,
    filters,
    setFilters,
    selectedTxId,
    setSelectedTxId,
    lineage,
    lineageLoading,
    togglePaused: () => setPaused((p) => !p),
    refresh,
    submitTransaction,
    simulateOne,
  };
}
