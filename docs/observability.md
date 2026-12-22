# Observability — startup-program tools, one layer

Dec 22, 2026. Hamza ordered integrating the monitoring systems from the
startup programs we hold: models/agents, site, clicks, and issue extraction.
Code lives in `src/lib/observability/` (+ existing `src/lib/sentry.ts`,
`src/lib/webVitals.ts`, `src/lib/evals/futureAgiCore.server.ts`).

## What we actually hold (verified from records, not marketing)

| Tool | Grant | State | Covers |
|---|---|---|---|
| Mixpanel | Accepted Dec 1, 2026, first year free up to 1B events; **data must flow within 90 days** (~Mar 1, 2027) or removal | Browser code ready, needs project token; funnel emitters wired in code (signup_completed, first_task, bot_created, checkout_started, payment_completed) but no event seen live until token set | Site, clicks, rage/dead clicks; funnel after emitters are wired |
| Sentry | $5,000 startup credit recorded as added Nov 30, 2026 | Browser + server code ready; DSN/project activation not verified, and records also list a card gate — verify in the account before entering any card | Errors, session replay (masked), issue extraction |
| Langfuse | $2,000/12mo startup credit; coupon was in the approval email | Code ready, needs claimed project keys | Model/agent step metadata: provider, model, step, tool count, status (no latency/content yet) |
| Future AGI | $1,000/mo × 6 accepted Dec 16 | Eval helper exists but has no caller; **OFF until card approval** (house rule) | Sampled answer-quality evals after wiring + approval |
| GTM + Meta Pixel + Clarity | Scripts are in `src/routes/__root.tsx` | Mirrored events + Clarity tags in code; live receipt not re-verified in this review | Ads attribution, heatmaps/recordings |
| Statsig | Listed accepted Dec 15, later records say **unconfirmed** | Not integrated until confirmed | Experiments/flags (later) |
| PostHog / Amplitude / Grafana / OpenTelemetry | No accepted grant or code in this package | **Not integrated** — do not report them as active | — |

## Wiring

- Browser (`client.ts`, booted on idle in `spaBoot.ts`): Mixpanel HTTP
  ingestion (no SDK in bundle), click/rage/dead-click capture, page views
  from `PageViewTracker`, mirrors into GTM `dataLayer` (`ceyo_*` events)
  and Clarity custom tags. Respects DNT + `ceyo_analytics_consent=denied`.
  Initial page views are de-duplicated; click labels use only
  `data-track`/`aria-label`/element type, never visible row text.
  `identify()` runs on auth changes (`authStore.ts`); sign-out clears ids.
  Optional tracking is consent-gated (cookie banner): nothing loads on
  reject / no-choice / Do-Not-Track.
- Server (`server.server.ts`): `traceAgentStep` fires from `agentLoop`
  `noteProvider` when a provider response is accepted;
  `reportProvidersDown` fans out to Sentry + Langfuse + Mixpanel.
  Server-truth funnel events are wired to real success points (Dec 22):
  `checkout_started` when a Kashier pending order is created,
  `payment_completed` only when `settle_payment_order` returns true
  (webhook/wallet/renewal — replays never double-count, deterministic
  `$insert_id` per order), `first_task` when an agent turn completes
  with a real answer, `signup_completed` when a Telegram account is
  created server-side. Web OTP signup has no server hook in this repo
  (Supabase Auth is client-side), so it remains client `trackOnce`
  until a Supabase auth webhook is configured. All fail-soft, metadata
  only, silent no-op without keys — no live arrival is claimed.
- Issue extraction: `node scripts/observability-digest.mjs` prints top
  Sentry issues + Langfuse model/error summary (read-only, cron-safe;
  20s timeouts, exit 1 when a configured tool fails, exit 0 when simply
  not configured). Mixpanel is not in the digest (no service-account
  read wired) and the script says so.
- Privacy: metadata only. `sanitizeProps` strips content/secrets/emails at
  the boundary; Langfuse gets no prompt/reply. There is no content-capture
  sender to enable accidentally.
- Deployment check Dec 22, 2026: the observability zip was extracted on
  GitHub main (`5013bd0`), but the visible Vercel project
  `cosmic-momentum-compass` deployment for that commit ended `ERROR`
  because the package removed the legacy `providerKey` export used by
  `src/lib/voice/murfCore.server.ts` and
  `src/lib/eval/futureAgiCore.server.ts`. A compatibility alias is now in
  `providerKey.server.ts`; it still needs publishing and a Ready deployment
  on the dedicated live project before any sink can be called active.

## Activation checklist (browser steps for the parent agent)

1. Mixpanel: sign in (hello@ceyo.si), create project "Ceyo", copy project
   token → set `VITE_MIXPANEL_TOKEN` on the live Vercel project `ceyo`
   (hello-95395439) + pool provider `mixpanel` in Supabase. Verify a
   `page_view` + `click` land in Mixpanel Live View. **Before ~Mar 1, 2027.**
2. Langfuse: claim $2k startup credit, create project, keys → Supabase
   pool providers `langfuse_public` / `langfuse_secret` (env fallback
   `LANGFUSE_PUBLIC_KEY/SECRET_KEY`). Verify a trace after one chat.
3. Sentry: sign in and verify whether the recorded $5,000 credit/project
   is already usable. If the account asks for a card, stop for Hamza's
   explicit approval (do not enter a card without it). Then DSN →
   `VITE_SENTRY_DSN` + `SENTRY_DSN`, verify a test error + replay masking.
4. Future AGI: card gate is confirmed; after Hamza's approval, wire a
   sampled caller first, then set pool `futureagi` / `futureagi_secret` +
   `future_agi_enabled=1` and verify one eval result.
5. Digest cron: weekly `observability-digest.mjs` with
   `SENTRY_AUTH_TOKEN/SENTRY_ORG/SENTRY_PROJECT` + Langfuse keys; report
   top issues to Hamza, fix root causes, never just silence.

## Env vars

See `.env.example` observability block. Pool-first per house rule
(Supabase `provider_api_keys`), env fallback only.
