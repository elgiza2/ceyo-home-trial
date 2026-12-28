import { createFileRoute } from "@tanstack/react-router";
import { docsHead, docsRouteComponent } from "@/pages/docs/DocsRoute";
export const Route = createFileRoute("/docs/")({ component: docsRouteComponent(undefined), head: () => docsHead(undefined) });
