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
      createElement("div", { "aria-busy": true, style: { minHeight: "100dvh", padding: 20, boxSizing: "border-box" } },
        createElement("style", null, "@keyframes ceyo-skel{0%{opacity:.35}50%{opacity:.7}100%{opacity:.35}}.ceyo-skel{animation:ceyo-skel 1.2s ease-in-out infinite;background:rgba(127,127,127,.22);border-radius:14px}"),
        createElement("div", { className: "ceyo-skel", style: { width: 140, height: 28, marginBottom: 24 } }),
        createElement("div", { className: "ceyo-skel", style: { height: 120, marginBottom: 14 } }),
        createElement("div", { className: "ceyo-skel", style: { height: 72, marginBottom: 14 } }),
        createElement("div", { className: "ceyo-skel", style: { height: 72, width: "70%" } })),
  });

  return router;
};
