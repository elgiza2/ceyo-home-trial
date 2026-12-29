import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { docsHead } from "@/pages/docs/DocsRoute";

export const Route = createFileRoute("/docs/")({
  component: lazyRouteComponent(() => import("@/pages/docs/DocsRoutePage"), "DocsIndexPage"),
  head: () => docsHead(undefined),
});
