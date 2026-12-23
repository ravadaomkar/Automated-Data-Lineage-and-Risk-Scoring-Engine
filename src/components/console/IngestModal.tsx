import { useState, type FormEvent } from "react";
import { REGIONS, type Region } from "@/constants/regions";
import { RULES, type Rule } from "@/constants/rules";
import type { TransactionCreateInput } from "@/types/transaction";

export function IngestModal({ open, onClose, onSubmit }: { open: boolean; onClose: () => void; onSubmit: (input: TransactionCreateInput) => Promise<void> }) {
  const [amt, setAmt] = useState("275000");
  const [rule, setRule] = useState<Rule>("AML-33");
  const [region, setRegion] = useState<Region>("us-east-1");
  const [duplicateRef, setDuplicateRef] = useState("");
  const [missingKyc, setMissingKyc] = useState(false);
  const [sanctionMatch, setSanctionMatch] = useState(false);
  const [currencyMismatch, setCurrencyMismatch] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numericAmt = Number(amt);
    if (!Number.isFinite(numericAmt) || numericAmt <= 0) return setError("Enter a positive amount.");
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        amt: numericAmt, rule, region,
        missing_kyc: missingKyc, sanction_match: sanctionMatch, currency_mismatch: currencyMismatch,
        duplicate_ref: duplicateRef.trim() || undefined, source_system: "manual.console",
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-[var(--shadow-panel)]">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">Ingest transaction</h2>
          <button onClick={onClose} className="font-mono text-xs text-muted-foreground hover:text-foreground">✕</button>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-mono uppercase tracking-widest text-muted-foreground">Amount (USD)</label>
            <input type="number" step="0.01" min="0.01" value={amt} onChange={(e) => setAmt(e.target.value)} className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={rule} onChange={(e) => setRule(e.target.value as Rule)} className="h-9 rounded-md border border-border bg-background px-2 font-mono">
              {RULES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={region} onChange={(e) => setRegion(e.target.value as Region)} className="h-9 rounded-md border border-border bg-background px-2 font-mono">
              {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <input type="text" maxLength={64} value={duplicateRef} onChange={(e) => setDuplicateRef(e.target.value)} placeholder="Settlement ref (optional, duplicate check)" className="h-9 w-full rounded-md border border-border bg-background px-3 font-mono" />
          <div className="space-y-2 rounded-md border border-border bg-background/50 p-3">
            <label className="flex items-center gap-2"><input type="checkbox" checked={missingKyc} onChange={(e) => setMissingKyc(e.target.checked)} /><span>KYC missing (+65)</span></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={sanctionMatch} onChange={(e) => setSanctionMatch(e.target.checked)} /><span>Sanction match (+85)</span></label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={currencyMismatch} onChange={(e) => setCurrencyMismatch(e.target.checked)} /><span>Currency mismatch (+55)</span></label>
          </div>
          {error && <p className="text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="h-9 rounded-md border border-border px-4">Cancel</button>
            <button type="submit" disabled={submitting} className="h-9 rounded-md px-4 font-medium text-primary-foreground" style={{ background: "var(--gradient-signal)" }}>
              {submitting ? "Scoring..." : "Submit & Anchor"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
