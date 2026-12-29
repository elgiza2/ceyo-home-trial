# Ceyo performance architecture (29 Dec 2026)

## Baseline measured before this pass
- Review host `/`: HTML 24,034 B, TTFB 1.02–1.31 s (3 curl runs), function region iad1.
- First paint preloaded chunks the app home never uses: CompanyPages, developers,
  startups, DocsRoute JS (~49 KB raw) plus CompanyPages/company-pages/ceyo CSS
  (~87 KB raw) on top of the 324 KB critical index CSS.
- Client entry JS 359 KB raw / 112 KB gzip; 251 JS assets; .vercel/output 76 MB.
- Largest lazy chunks: livekitCall 577 KB, HubChat 460 KB, integrationsData 238 KB.

## Implemented this pass
- Company/docs/developers/startups pages are true lazy route components; their
  JS/CSS no longer preload on the app home. Head metadata stays in light modules
  so SSR titles/canonicals are unchanged and trust pages still server-render.
- Vercel functions pinned to fra1 (Frankfurt) instead of iad1: users are in
  Egypt/Europe, so every SSR/API/AI round trip drops a transatlantic hop.
- Assets service worker also registers on the ceyo-review deployment host:
  hashed assets cache-first, navigation network-first with navigation preload,
  never HTML/API/private data.
- Speculation Rules prefetch /pricing and /welcome at moderate eagerness.
- React Query: staleTime 60 s, gcTime 10 min, no refetch-on-window-focus storm
  (realtime subscriptions push changes).
- Removed an unused CloudFront preconnect from every page head.

## Already in place (verified in code)
- Optimistic chat sends reconciled by message id; history capped at latest 150.
- nextHop single sequential warm-up scheduler; intent preload in TanStack router.
- content-visibility on chat rows; deferred non-first-screen CSS; idle Sentry,
  web-vitals, analytics consent-gated; SW navigation preload.
- DB indexes for messages/conversations/jobs/routines in
  docs/sql/20261212-scale-phase7.sql (apply state must be verified in Supabase).
- Cloudflare edge cache for public landing/pricing HTML only; app/API no-store.

## Remaining bottlenecks, ranked
1. Critical CSS 324 KB raw (58 KB gzip): Tailwind scans the whole app plus
   legacy sheets in src/styles/app.css. Split per-surface CSS entries.
2. Entry JS 359 KB: routeTree imports every file route. Needs route grouping
   or a slimmer app shell entry for app hosts.
3. HubChat 460 KB and livekitCall 577 KB lazy chunks: split markdown/katex,
   genui and call UI behind intent.
4. AI time-to-first-token: sequential auth → conversation → usage → rate limit
   → context → tools in /api/ceyo-chat before streaming starts; parallelise
   independent reads and emit the first status event immediately.
5. Verify scale-phase7 indexes + RLS plans with EXPLAIN ANALYZE in Supabase;
   add keyset pagination where offset/limit scans remain.
6. Real-user INP/LCP dashboards from web-vitals + SLO events; load test before
   marketing. No claim of readiness until OTP + real Kashier payment pass.

## Speed pass 2 (29 Dec 2026, evening)
- HubChat chunk split: markdown+KaTeX (FormattedAnswer, 279 KB JS + 30 KB CSS)
  and media/task/video/interactive cards are lazy; plain message text paints
  immediately and formatting swaps in. HubChat JS 460 KB -> 155 KB.
- Remaining: critical CSS 327 KB and entry JS 365 KB need per-surface CSS
  entries / slimmer shell (visual-regression risk, do with phone QA).
