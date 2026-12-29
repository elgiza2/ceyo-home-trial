import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { createElement } from "react";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        // Defaults (retry 3x, instant staleness) made screens flicker and
        // hammer the backend on slow networks. One retry, brief freshness
        // window; explicit per-query options still win.
        retry: 1,
        staleTime: 30_000,
        gcTime: 5 * 60_000,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreload: "intent",
    defaultPreloadStaleTime: 30_000,
    // No loading screens: themed background only while a chunk downloads.
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
    defaultPendingComponent: () => createElement("div", { "aria-hidden": true, style: { minHeight: "100dvh" } }),
  });

  return router;
};
