# Ceyo

## Current work (Dec 18, 2026)

- Ceyo Control v8 (Dec 20, 2026, local package): separate Android companion
  links via ceyo.si/link (signup first there if signed out, then automatic
  return), orders come from Ceyo chat through the approval-gated
  `phone_control` tool and `/api/control/*` queue. Apply
  `docs/sql/20261220-control-link.sql` in Supabase before live linking works.
  English UI everywhere.

- Premium/free-limit fix (Dec 19, 2026, local only): paid daily cap is
  floored at the free cap (Plus sat below free), provider live-status
  spellings and paid-order spellings reconcile as paid, browser minutes
  read real entitlement, and `docs/sql/20261219-premium-free-limit-fix.sql`
  syncs profiles.plan/status at settlement. Not published; SQL not applied.

- Guest entry (Dec 19, 2026, local only): root/pricing Start CTAs go to
  `/welcome` on the app host instead of straight to signup. First-visit
  guests see Welcome, then Get Started continues to signup (plan/interval/
  ref preserved); returning guests who finished Welcome skip to signup;
  signed-in users go home. Gate: `src/lib/welcomeGate.ts` +
  `WelcomeGate` shared by both routers.

- Owner clarification: **publishing is on Lovable, but the database and
  keys are stored in Supabase, not Lovable.** No Lovable secret or Vercel
  env is the primary store for any service key; host env holds only the
  Supabase bootstrap (`SUPABASE_URL` / service-role / publishable) and is
  otherwise fallback only.
- Supabase pool-first audit done for Composio (`composio`), Keenable
  (`keenable`), Murf (`murf` + `murf_voice_id`), Future AGI
  (`futureagi` / `futureagi_secret` / `future_agi_enabled`, still OFF
  until card approval), the cross-server master key
  (`ceyo_master_api_key`), and `/auth/shodi` (Quantum-style design +
  build fixes, carried in the same publish package). Canonical provider
  mappings live in `src/lib/keys/secrets.server.ts`; the API-site gateway
  now reads `provider_api_keys` by `status='active'` (it previously
  filtered on a non-existent `is_active` column, so pool keys never
  loaded there).
- Two different Shodi keys, never conflated:
  1. Ceyo API user key `ceyo_live_…` — hash only in Ceyo Supabase
     `ceyo_api_keys` (Hamza's row), raw value only in Shodi Apps 1
     `waneesa_provider_api_keys` provider `ceyo`.
  2. Cross-server master key — Ceyo `provider_api_keys` provider
     `ceyo_master_api_key`, same value in Shodi Apps 1
     `waneesa_provider_api_keys` provider `ceyo_master_api_key`.
  The Apps 1 plaintext `ceyo_api_keys` table is wrong/noncanonical and
  must not be used. Contracts: `docs/cross-shodi-master-api.md`,
  `docs/cross-shodi-auth.md`.
- Shodi internal key (Dec 18, 2026, Hamza: make an internal key from
  Ceyo's own database, no api.ceyo.si sign-in): master action
  `internal_api_key` (master-key only, no user token) mints a
  `ceyo_live_…` key, stores only its hash in `ceyo_api_keys` under the
  owner's account (name `Shodi internal`, previous internal keys older
  than 5 minutes revoked), and returns the raw value once to the Shodi
  server, which stores it in Apps 1 `waneesa_provider_api_keys`
  provider `ceyo` and self-provisions whenever that row is missing.
  Shodi proxy side is deployed live (her-proxy production
  `dpl_7bEds8WydMcb6SdkjffbaxQ4BmEM`, READY, aliases shodi.ceyo.si +
  her-proxy.vercel.app); live health still `ceyoConfigured:false`
  until this Ceyo package is published on Lovable, after which the
  first health/chat call provisions the key and Ceyo becomes primary.
- Ceyo API (api.ceyo.si): extract the publish zip to `main`, Lovable
  publish, point api.ceyo.si DNS to the same project, host-route
  root -> /developers on the api host only, apply `docs/sql`, key
  creation via `/developers` (`newApiKey` + `hashKey`, shown once).
  Real: text Groq/Mistral pool, voice Cartesia+Groq Whisper, image
  Gemini/Pollinations, video queued job (worker/provider must fill
  `result_url` before claiming video generation live).

## Verification (local only — nothing here is live yet)

- Dec 19, 2026 welcome gate: welcomeGate + landing suites 56/56 passed;
  `npx tsc --noEmit` clean; `npm run build` succeeded. Not published.

- Dec 18, 2026 targeted tests: 11 files / 145 tests passed (secrets
  provider mappings, providerKey pool+env fallback incl.
  keenable/murf/futureagi, apiSite gateway pool-first, catalog/master
  key, Murf, Future AGI off-by-default, Keenable mapping, Composio,
  config-status).
- `npx tsc --noEmit` clean; `npm run build` succeeded (auth/shodi route
  present in the server output).
- Dec 18, 2026 internal-key round: `masterApi.test.ts` 6/6 passed;
  Shodi proxy tests 3/3 (pool routing + internal-key
  self-provisioning mock: mint -> store in Apps 1 -> chat primary
  `ceyo`, raw value absent from health/chat bodies); her-proxy
  production deployment READY and live health checked (still
  `ceyoConfigured:false`, primary groq — Ceyo side not published yet).
- NOT verified live: GitHub extract, Lovable publish, Supabase key rows
  (by provider name only, values never in chat/repo), `/auth/shodi` on
  app.ceyo.si, master `health`/entitlement/agent, and the Shodi proxy
  reading its Supabase rows. Do not claim any of these until checked on
  the live surface.
