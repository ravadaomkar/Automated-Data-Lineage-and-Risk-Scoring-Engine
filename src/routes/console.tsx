import { createFileRoute } from "@tanstack/react-router";
import { Console } from "@/components/console";

export const Route = createFileRoute("/console")({
  head: () => ({
    meta: [{ title: "Live Console — Data Lineage Engine" }],
  }),
  component: () => <Console />,
});
