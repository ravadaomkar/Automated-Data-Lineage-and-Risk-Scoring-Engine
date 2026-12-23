import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { PageContainer } from "@/components/layout/PageContainer";
import {
  getCsvExportUrl,
  getTransactions,
  pullLiveFeed,
  uploadCsvFile,
  type CsvUploadResult,
} from "@/services/transactions/transaction.service";
import type { Transaction } from "@/types/transaction";
import { formatUsd } from "@/utils/currency";

export function Landing() {
  const [rows, setRows] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [pair, setPair] = useState("BTC-USD");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const loadLive = async () => {
    try {
      const res = await getTransactions({ limit: 12 });
      setRows(res.transactions);
    } catch {
      setNotice("Backend offline — start FastAPI on port 8000 to stream live data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadLive();
    const id = window.setInterval(() => void loadLive(), 5000);
    return () => window.clearInterval(id);
  }, []);

  const handlePullLive = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await pullLiveFeed(pair, 5);
      setNotice(`Pulled ${res.total} live ${pair} trades from Kraken and hashed into ledger.`);
      await loadLive();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Failed to fetch live feed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCsvPick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setNotice(null);
    try {
      const result: CsvUploadResult = await uploadCsvFile(file);
      setNotice(
        `CSV "${result.filename}": ${result.ingested} scored (${result.passed} PASS, ${result.quarantined} QUAR, ${result.skipped} skipped).`,
      );
      await loadLive();
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "CSV upload failed.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <PageContainer>
      <Navbar />
      <section className="relative overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 bg-grid opacity-50" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-[1fr_1.2fr] lg:py-20">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse-dot" />
              <span className="font-mono uppercase tracking-widest">Live feed + CSV ingestion</span>
            </div>
            <h1 className="mt-5 text-4xl font-medium tracking-tight sm:text-5xl">
              Automated Data Lineage &amp; Risk Scoring Engine
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground">
              Upload any CSV dataset or pull real-time market trades directly from Kraken. Every
              record is risk-scored, deduplicated, and anchored in a SHA-256 lineage chain.
            </p>

            <input
              ref={fileRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={(e) => void handleCsvPick(e.target.files?.[0])}
            />

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="inline-flex h-11 items-center rounded-md px-5 text-sm font-medium text-primary-foreground shadow-[var(--shadow-glow)] transition hover:opacity-90 disabled:opacity-50"
                style={{ background: "var(--gradient-signal)" }}
              >
                {busy ? "Processing..." : "Upload CSV"}
              </button>

              <select
                value={pair}
                onChange={(e) => setPair(e.target.value)}
                className="h-11 rounded-md border border-border bg-card px-3 font-mono text-xs text-foreground"
              >
                <option value="BTC-USD">BTC-USD (Kraken)</option>
                <option value="ETH-USD">ETH-USD (Kraken)</option>
                <option value="SOL-USD">SOL-USD (Kraken)</option>
              </select>

              <button
                onClick={() => void handlePullLive()}
                disabled={busy}
                className="inline-flex h-11 items-center rounded-md border border-border bg-card px-4 text-sm font-medium transition hover:bg-secondary disabled:opacity-50"
              >
                Pull live trades
              </button>

              <Link
                to="/console"
                className="inline-flex h-11 items-center rounded-md border border-primary/40 bg-primary/10 px-4 text-sm font-medium text-primary transition hover:bg-primary/20"
              >
                Open full console →
              </Link>
            </div>

            {notice && (
              <div className="mt-4 rounded-md border border-border bg-card/80 px-3 py-2 font-mono text-xs text-foreground">
                {notice}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-4 font-mono text-xs text-muted-foreground">
              <a href={getCsvExportUrl("PASS")} className="underline hover:text-foreground">Download PASS CSV</a>
              <a href={getCsvExportUrl("QUAR")} className="underline hover:text-foreground">Download QUAR CSV</a>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-panel)]">
            <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
              <span className="font-mono text-xs text-muted-foreground">live ledger · latest 12 records</span>
              <span className="font-mono text-[10px] uppercase tracking-widest text-primary">
                ● auto-refresh 5s
              </span>
            </div>
            <div className="max-h-[420px] overflow-x-auto overflow-y-auto">
              <table className="w-full font-mono text-xs">
                <thead className="sticky top-0 bg-card text-[10px] uppercase tracking-widest text-muted-foreground">
                  <tr className="border-b border-border">
                    <th className="px-4 py-2 text-left font-normal">time</th>
                    <th className="px-4 py-2 text-left font-normal">source</th>
                    <th className="px-4 py-2 text-right font-normal">amount</th>
                    <th className="px-4 py-2 text-left font-normal">rule</th>
                    <th className="px-4 py-2 text-right font-normal">risk</th>
                    <th className="px-4 py-2 text-right font-normal">state</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">Loading live data...</td></tr>
                  ) : rows.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">No records yet — upload a CSV or pull live Kraken trades.</td></tr>
                  ) : (
                    rows.map((r) => (
                      <tr key={r.id} className="border-b border-border/40">
                        <td className="px-4 py-2 text-muted-foreground">{r.t}</td>
                        <td className="px-4 py-2 text-muted-foreground">{r.sourceSystem ?? "api"}</td>
                        <td className="px-4 py-2 text-right">{formatUsd(r.amt)}</td>
                        <td className="px-4 py-2 text-muted-foreground">{r.rule}</td>
                        <td className="px-4 py-2 text-right">{r.riskScore}</td>
                        <td className="px-4 py-2 text-right"><StatusBadge status={r.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </PageContainer>
  );
}
