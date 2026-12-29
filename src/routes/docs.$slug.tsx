import { createFileRoute, lazyRouteComponent } from "@tanstack/react-router";
import { docsHead } from "@/pages/docs/DocsRoute";

export const Route = createFileRoute("/docs/$slug")({
  component: lazyRouteComponent(() => import("@/pages/docs/DocsRoutePage"), "DocsSlugPage"),
  head: ({ params }) => docsHead(params.slug),
});
