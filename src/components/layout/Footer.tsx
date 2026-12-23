import { Link } from "@tanstack/react-router";

export function Footer() {
  return (
    <footer className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-10 text-xs text-muted-foreground sm:flex-row sm:items-center">
      <div className="font-mono">Automated Data Lineage &amp; Risk Scoring Engine</div>
      <div className="flex gap-6 font-mono uppercase tracking-widest">
        <Link to="/console" className="hover:text-foreground">Console</Link>
        <a href="http://localhost:8000/docs" target="_blank" rel="noreferrer" className="hover:text-foreground">OpenAPI</a>
        <a href="http://localhost:8000/api/lineage/verify" target="_blank" rel="noreferrer" className="hover:text-foreground">Verify chain</a>
      </div>
    </footer>
  );
}
