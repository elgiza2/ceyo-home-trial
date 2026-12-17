# Master API — Ceyo agent for the Shodi server

Decided Dec 17, 2026: Shodi's server can run the Ceyo agent (the user's
primary bot, its memory/skills and its workspace tools) through one
server-to-server Master API, instead of Shodi holding its own provider
keys for agent work. **No secret value is in this document, in any app,
or in chat.** The master key exists only in server stores:

- Ceyo: `provider_api_keys` pool row `ceyo_master_api_key`, or Lovable
  secret `CEYO_MASTER_API_KEY` (Cosmic Momentum Compass).
- Shodi proxy (Vercel `her-proxy`): env `CEYO_MASTER_API_KEY`, same value,
  pasted directly into Vercel by the operator/browser — never via chat.

Generate a fresh random key of at least 32 characters (48+ recommended),
paste it into both stores in the same sitting, publish/redeploy both,
then verify with `health`. Rotate by replacing both values together;
the old value stops working as soon as Ceyo republishes. A missing or
short key fails closed (`503 master_not_configured`) — there is no
default or fallback key.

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
  Forwards to the Master API with the env key; returns the same JSON.
- `POST /v1/ceyo/entitlement` — same headers, no body needed.
- `GET /health` reports `ceyoMasterConfigured: true|false` (no value).
- Unconfigured key ⇒ `503 ceyo_master_not_configured`; the app falls
  back to its normal provider chain. Fail closed, never a guessed key.

Optional env: `CEYO_MASTER_URL` overrides the endpoint (default
`https://app.ceyo.si/api/cross/master`).

## Operator checklist (no values here)

1. Publish the Ceyo package (GitHub extract + Lovable publish).
2. Create the key and paste it directly into Lovable secret
   `CEYO_MASTER_API_KEY` (Cosmic) and Vercel env `CEYO_MASTER_API_KEY`
   (`her-proxy`); redeploy the proxy. Do not send it through chat.
3. Verify: proxy `GET /health` shows `ceyoMasterConfigured: true`;
   `POST /v1/ceyo/entitlement` with a signed-in test account returns
   its real tier; `POST /v1/ceyo/agent` with a search question returns
   text + `toolsUsed` containing a search tool, and the exchange
   appears in that account's Ceyo chat. Wrong/absent master key must
   return `401`/`503`, never a reply.
