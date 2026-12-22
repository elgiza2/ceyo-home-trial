# Observability — startup-program tools, one layer

Dec 22, 2026. Hamza ordered integrating the monitoring systems from the
startup programs we hold: models/agents, site, clicks, and issue extraction.
Code lives in `src/lib/observability/` (+ existing `src/lib/sentry.ts`,
`src/lib/webVitals.ts`, `src/lib/evals/futureAgiCore.server.ts`).

## What we actually hold (verified from records, not marketing)

| Tool | Grant | State | Covers |
|---|---|---|---|
| Mixpanel | Accepted Dec 1, 2026, first year free up to 1B events; **data must flow within 90 days** (~Mar 1, 2027) or removal | Code ready, needs project token | Site, clicks, rage/dead clicks, funnel (signup → first task → payment) |
| Sentry | $5,000/yr startup credit | Code ready (browser + server); activation is **card-gated** — needs Hamza's card approval | Errors, session replay (masked), issue extraction |
| Langfuse | $2,000/12mo startup credit | Code ready, needs project keys (apply/claim) | Model/agent traces per step: provider, model, latency, status |
| Future AGI | $1,000/mo × 6 accepted Dec 16 | Eval hook ready, **OFF until card approval** (house rule) | Sampled answer-quality evals |
| GTM + Meta Pixel + Clarity | Already live in `src/routes/__root.tsx` | Mirrored events + Clarity tags added | Ads attribution, heatmaps/recordings |
| Statsig | Listed accepted Dec 15, later records say **unconfirmed** | Not integrated until confirmed | Experiments/flags (later) |
| PostHog / Amplitude | Not accepted (Amplitude = apply; PostHog emails were teammate invites) | Not integrated | — |

## Wiring

- Browser (`client.ts`, booted on idle in `spaBoot.ts`): Mixpanel HTTP
  ingestion (no SDK in bundle), click/rage/dead-click capture, page views
  from `PageViewTracker`, mirrors into GTM `dataLayer` (`ceyo_*` events)
  and Clarity custom tags. Respects DNT + `ceyo_analytics_consent=denied`.
- Server (`server.server.ts`): `traceAgentStep` fires from `agentLoop`
  `noteProvider` (every model step), `reportProvidersDown` fans out to
  Sentry + Langfuse + Mixpanel. `trackServerEvent` for server-truth funnel.
- Issue extraction: `node scripts/observability-digest.mjs` prints top
  Sentry issues + Langfuse model/error summary (read-only, cron-safe).
- Privacy: metadata only. `sanitizeProps` strips content/secrets/emails at
  the boundary; Langfuse gets no prompt/reply unless owner sets
  `LANGFUSE_CAPTURE_CONTENT=1` (not implemented as a sender — deliberate).

## Activation checklist (browser steps for the parent agent)

1. Mixpanel: sign in (hello@ceyo.si), create project "Ceyo", copy project
   token → set `VITE_MIXPANEL_TOKEN` on the live Vercel project `ceyo`
   (hello-95395439) + pool provider `mixpanel` in Supabase. Verify a
   `page_view` + `click` land in Mixpanel Live View. **Before ~Mar 1, 2027.**
2. Langfuse: claim $2k startup credit, create project, keys → Supabase
   pool providers `langfuse_public` / `langfuse_secret` (env fallback
   `LANGFUSE_PUBLIC_KEY/SECRET_KEY`). Verify a trace after one chat.
3. Sentry: activation needs Hamza's card approval first (do not enter a
   card without it). Then DSN → `VITE_SENTRY_DSN` + `SENTRY_DSN`, verify a
   test error + replay masking.
4. Future AGI: same card gate; after approval set pool `futureagi` /
   `futureagi_secret` + `future_agi_enabled=1`.
5. Digest cron: weekly `observability-digest.mjs` with
   `SENTRY_AUTH_TOKEN/SENTRY_ORG/SENTRY_PROJECT` + Langfuse keys; report
   top issues to Hamza, fix root causes, never just silence.

## Env vars

See `.env.example` observability block. Pool-first per house rule
(Supabase `provider_api_keys`), env fallback only.
