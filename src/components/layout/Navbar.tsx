import { Link } from "@tanstack/react-router";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="grid h-7 w-7 place-items-center rounded-md" style={{ background: "var(--gradient-signal)" }}>
            <span className="font-mono text-[11px] font-bold text-primary-foreground">DL</span>
          </span>
          <span className="text-sm font-semibold tracking-tight">Data Lineage Engine</span>
        </Link>
        <div className="flex items-center gap-3">
          <a href="http://localhost:8000/docs" target="_blank" rel="noreferrer" className="hidden text-sm text-muted-foreground transition hover:text-foreground sm:block">
            API docs
          </a>
          <Link to="/console" className="inline-flex h-8 items-center rounded-md px-3 text-xs font-medium text-primary-foreground" style={{ background: "var(--gradient-signal)" }}>
            Open console â†’
          </Link>
        </div>
      </div>
    </header>
  );
}
