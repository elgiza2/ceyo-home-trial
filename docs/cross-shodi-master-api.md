# Master API — Ceyo agent for the Shodi server

Decided Dec 17, 2026: Shodi's server can run the Ceyo agent (the user's
primary bot, its memory/skills and its workspace tools) through one
server-to-server Master API, instead of Shodi holding its own provider
keys for agent work. **No secret value is in this document, in any app,
or in chat.**

Owner clarification Dec 18, 2026: **publishing is on Lovable, but the
database and keys are stored in Supabase, not Lovable.** No Lovable
secret and no Vercel env is the primary store for either key below;
host env is fallback only, except the Supabase bootstrap itself
(`SUPABASE_URL` / service-role / publishable), which must stay in the
host env so the server can reach Supabase at all.

Two DIFFERENT keys — never conflated:

1. **Ceyo API user key (`ceyo_live_…`)** — a normal per-user API key.
   Only its SHA-256 hash belongs in Ceyo Supabase `ceyo_api_keys`
   (Hamza's row; created via `/developers`, shown once). The raw value
   belongs only in Shodi Supabase (Apps 1) `waneesa_provider_api_keys`
   with provider `ceyo`, where the Shodi server reads it. The Apps 1
   plaintext `ceyo_api_keys` table created in the browser is
   wrong/noncanonical and must not be used.
2. **Cross-server master key** (this document) — server-to-server only:
   - Ceyo Supabase: `provider_api_keys`, provider `ceyo_master_api_key`,
     `status = 'active'` (read pool-first via
     `poolSecret("CEYO_MASTER_API_KEY")` in `verifyMasterKey`).
   - Shodi Supabase (Apps 1): `waneesa_provider_api_keys`, provider
     `ceyo_master_api_key`, same value.

Generate a fresh random master key of at least 32 characters (48+
recommended), write it into both Supabase rows in the same sitting
(never via chat), publish Ceyo on Lovable / redeploy the Shodi proxy,
then verify with `health`. Rotate by replacing both Supabase values
together. A missing or short key fails closed
(`503 master_not_configured`) — there is no default or fallback key.

## Endpoint

`POST https://app.ceyo.si/api/cross/master` (`GET` = health only)

Headers (both required except health, which needs only the first):

- `x-ceyo-master-key: <server key>` — identifies the Shodi server.
- `x-ceyo-user-token: <user Ceyo access token>` — the signed-in user's
  own token from the unified-account gateway
  (`docs/cross-shodi-auth.md`). Identity, RLS, usage metering and
  entitlement all stay per-user; the master key alone unlocks nobody.

All responses are `Cache-Control: no-store`. Errors are
`{ error, code }`: `401 master_unauthorized`, `401 unauthorized`,
`400 invalid_request`, `402 usage_exhausted`, `404 conversation_not_found`,
`409 no_bot | duplicate_request`, `502 agent_failed | agent_empty`,
`503 master_not_configured | usage_unavailable | context_unavailable |
unavailable`.

### `{ "action": "health" }`

`{ ok: true, service: "ceyo-master-api", version: 1, capabilities: ["entitlement", "agent"] }`

### `{ "action": "internal_api_key" }` (master key only, no user token)

Mints Shodi's internal `ceyo_live_…` key from Ceyo's own database
(Hamza, Dec 18 2026 — no api.ceyo.si sign-in / email code). The hash
is stored in Ceyo `ceyo_api_keys` under the owner's account with name
`Shodi internal` (owner resolved from `CEYO_OWNER_USER_ID` /
`CEYO_OWNER_EMAIL` server config, else an existing internal key's
account, else the owner's known emails); previous internal keys older
than 5 minutes are revoked. Response `{ ok, apiKey, name }` goes only
to the master-authenticated Shodi server, which stores the raw value
in Apps 1 `waneesa_provider_api_keys` provider `ceyo`, disables older
`ceyo` rows, and self-provisions whenever that row is missing
(throttled per instance). The raw value is never returned to an app
or user and never logged. Errors: `503 owner_not_found`,
`503 internal_key_unavailable`, plus the master-key errors above.

### `{ "action": "entitlement" }`

Same shape as `GET /api/cross/entitlement`:
`{ userId, ceyo: { tier, paid }, shodi: { plus, source }, expiresAt }`.

### `{ "action": "agent", "message": "…", "conversationId"?: "…", "clientMessageId"?: "…", "timeZone"?: "Africa/Cairo" }`

Runs one full Ceyo agent turn for that user: primary bot, memory,
skills, workspace tools (search, files, connectors under the user's
Allow/Ask/Deny + bot allowlist, computer, cards-as-text), metered to
the user's own usage, bounded to 16 steps / ~100s. Both sides of the
exchange are saved in the Ceyo conversation (`Shodi · <bot>` when new),
so the work is visible in the Ceyo app too.

Returns `{ ok: true, text, conversationId, botId, toolsUsed: [names],
provider?, model? }`. Store `conversationId` in Shodi and send it back
for continuity; `clientMessageId` (uuid) makes retries safe
(`409 duplicate_request` instead of a double run).

Limits, honestly: the signed-in browser tool and approval cards live in
the Ceyo app, so they are disabled on this surface and the agent says
so instead of claiming access. Message cap 8,000 characters.

## Shodi proxy surface (app-facing, no master key ever leaves the proxy)

- `POST /v1/ceyo/agent` — device auth + `X-Ceyo-Access-Token` header,
  body `{ message, conversationId?, clientMessageId?, timeZone? }`.
  Forwards to the Master API with the master key read from Shodi
  Supabase (Apps 1) `waneesa_provider_api_keys` provider
  `ceyo_master_api_key`; returns the same JSON.
- `POST /v1/ceyo/entitlement` — same headers, no body needed.
- `GET /health` reports `ceyoMasterConfigured: true|false` (no value).
- Unconfigured key ⇒ `503 ceyo_master_not_configured`; the app falls
  back to its normal provider chain. Fail closed, never a guessed key.

Optional non-secret config: `CEYO_MASTER_URL` overrides the endpoint
(default `https://app.ceyo.si/api/cross/master`).

## Operator checklist (no values here)

1. Publish the Ceyo package (GitHub extract + Lovable publish).
   Lovable is publishing only — do not put either key in a Lovable
   secret or a Vercel env as its primary store.
2. In Supabase only (never via chat): write the master key to Ceyo
   `provider_api_keys` provider `ceyo_master_api_key` and the same
   value to Shodi Apps 1 `waneesa_provider_api_keys` provider
   `ceyo_master_api_key`; separately, ensure Hamza's `ceyo_live_…`
   hash row exists in Ceyo `ceyo_api_keys` and its raw value in Shodi
   Apps 1 `waneesa_provider_api_keys` provider `ceyo` (ignore/delete
   the noncanonical Apps 1 plaintext `ceyo_api_keys` table — do not
   read from it). Redeploy the Shodi proxy so it re-reads Supabase.
3. Verify: proxy `GET /health` shows `ceyoMasterConfigured: true`;
   `POST /v1/ceyo/entitlement` with a signed-in test account returns
   its real tier; `POST /v1/ceyo/agent` with a search question returns
   text + `toolsUsed` containing a search tool, and the exchange
   appears in that account's Ceyo chat. Wrong/absent master key must
   return `401`/`503`, never a reply.
