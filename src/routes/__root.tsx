import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Outlet, Link, createRootRouteWithContext, useRouter, HeadContent, Scripts } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { ErrorPanel } from "@/components/common/ErrorPanel";
import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <ErrorPanel
      eyebrow="404"
      title="Page not found"
      description="The page you're looking for doesn't exist."
      actions={<Link to="/" className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Go home</Link>}
    />
  );
}

function ErrorComponent({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <ErrorPanel
      title="This page didn't load"
      description="Check that the FastAPI backend is running and try again."
      actions={<button onClick={() => { router.invalidate(); reset(); }} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">Try again</button>}
    />
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Automated Data Lineage & Risk Scoring Engine" },
      { name: "description", content: "FastAPI and SQLAlchemy transaction risk scoring with SHA-256 lineage tracking." },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: ({ children }: { children: ReactNode }) => (
    <html lang="en">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  ),
  component: () => {
    const { queryClient } = Route.useRouteContext();
    return <QueryClientProvider client={queryClient}><Outlet /></QueryClientProvider>;
  },
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});
