import { Link } from "@tanstack/react-router";
import type { WsStatus } from "@/hooks/useWebSocket";

type Props = {
  paused: boolean;
  wsStatus: WsStatus;
  verifying: boolean;
  onPause: () => void;
  onRefresh: () => void;
  onSimulate: () => void;
  onOpenIngest: () => void;
  onVerify: () => void;
  onExport: () => void;
};

export function ConsoleHeader({
  paused, wsStatus, verifying, onPause, onRefresh, onSimulate, onOpenIngest, onVerify, onExport,
}: Props) {
  const statusLabel = paused ? "paused" : wsStatus === "open" ? "ws live" : wsStatus === "connecting" ? "connecting" : "polling";
  const dotClass = paused || wsStatus === "closed" ? "bg-muted-foreground" : "bg-primary animate-pulse-dot";

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex min-h-14 max-w-[1600px] flex-wrap items-center justify-between gap-3 px-6 py-2">
        <div className="flex items-center gap-4">
          <Link to="/" className="font-mono text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground">
            ← lineage engine
          </Link>
          <span className="h-4 w-px bg-border" />
          <span className="text-sm font-medium">Live console</span>
          <span className="hidden items-center gap-2 rounded-full border border-border bg-card px-2.5 py-0.5 sm:inline-flex">
            <span className={"h-1.5 w-1.5 rounded-full " + dotClass} />
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground">{statusLabel}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={onSimulate} className="h-8 rounded-md border border-border bg-card px-3 text-xs hover:bg-secondary">+ Simulate 1</button>
          <button onClick={onOpenIngest} className="h-8 rounded-md border border-primary/50 bg-primary/10 px-3 text-xs font-medium text-primary hover:bg-primary/20">+ Ingest</button>
          <button onClick={onVerify} disabled={verifying} className="h-8 rounded-md border border-border bg-card px-3 text-xs hover:bg-secondary disabled:opacity-50">
            {verifying ? "Verifying..." : "Verify chain"}
          </button>
          <button onClick={onRefresh} className="h-8 rounded-md border border-border bg-card px-3 text-xs hover:bg-secondary">Refresh</button>
          <button onClick={onPause} className="h-8 rounded-md border border-border bg-card px-3 text-xs hover:bg-secondary">{paused ? "Resume" : "Pause"}</button>
          <button onClick={onExport} className="h-8 rounded-md px-3 text-xs font-medium text-primary-foreground hover:opacity-90" style={{ background: "var(--gradient-signal)" }}>
            Export attestation
          </button>
        </div>
      </div>
    </header>
  );
}
