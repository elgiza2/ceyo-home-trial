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
        staleTime: 15_000,
      },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Instant shell instead of a black blank screen while a route chunk
    // (initial load, /auth, lazy pages) is still loading.
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
    defaultPendingComponent: () =>
      createElement("div", { "aria-busy": true, role: "status", "aria-label": "Loading Ceyo", style: { minHeight: "100dvh", display: "grid", placeItems: "center", background: "#fcfcfc", color: "#111", fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 700 } }, "Ceyo"),
  });

  return router;
};
