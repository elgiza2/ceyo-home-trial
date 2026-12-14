# Ceyo Native API v1 (Android internal)

Clean internal API for the native Android app. No WebView involvement:
the app authenticates with its Supabase session and joins the LiveKit
room with the Android LiveKit SDK.

Base URL: the deployed app origin (e.g. `https://app.ceyo.si`).
All endpoints require `Authorization: Bearer <Supabase access token>`
and return `Cache-Control: no-store`. Every response body carries
`"version": 1`. Errors are always:

```json
{ "version": 1, "error": { "code": "already_in_call", "message": "You're already in a call" } }
```

Switch on `error.code` (stable); `message` is human-readable English.

## POST /api/native/voice-session — start a call

Headers: `Authorization: Bearer …`, `Content-Type: application/json`.
Body (all fields optional; unknown fields are rejected with 400):

```json
{
  "botId": "uuid (optional; omitted = caller's primary bot)",
  "conversationId": "uuid|null (optional; omitted = bot's latest chat, created if none)",
  "groupId": "uuid|null (optional; group call, coordinator opens)",
  "languageHint": "ar (optional BCP-47-ish hint)",
  "reason": "optional, bot-placed call reason (max 2000 chars)",
  "client": { "platform": "android", "appVersion": "1.2.3" }
}
```

200 response:

```json
{
  "version": 1,
  "sessionId": "uuid",
  "room": "ceyo-call-xxxxxxxx-yyyyyyyy",
  "token": "<LiveKit join JWT, 30 min>",
  "livekitUrl": "wss://…",
  "expiresAt": "2026-12-14T09:41:00.000Z",
  "maxSeconds": 1800,
  "conversationId": "uuid",
  "groupId": null,
  "groupName": null,
  "members": [],
  "bot": { "id": "uuid", "name": "Sam", "avatar": { "color": "ocean", "imageUrl": null } },
  "language": "ar"
}
```

Join `livekitUrl` + `token` with the LiveKit SDK and publish the mic.
The voice agent is dispatched by the server with identity-only metadata;
persona/voice/language are resolved server-side from the bot row, and
each spoken turn runs through the signed `/api/voice-turn` endpoint, so
the transcript lands in `conversationId` with the same bot/memory/tools
as chat. `avatar.color` is one of
`aurora|ocean|ember|mint|sun|rose|mono`; `imageUrl` is null unless the
bot has a stored image. One live call per user.

## POST /api/native/voice-session/end — hang up / report

Idempotent; safe to retry. Disconnect locally regardless of the result.

```json
{ "sessionId": "uuid", "room": "ceyo-call-…", "state": "ended", "durationSeconds": 42 }
```

`state` is `ended | failed | interrupted`; `durationSeconds` optional.
200: `{ "version": 1, "sessionId": "…", "state": "ended", "roomClosed": true }`
(`roomClosed: false` = server could not reach LiveKit; the room still
expires via departure/empty timeouts.)

## GET /api/native/agent-activity — agent-working state

For native UI / notifications. Reads the existing owner-scoped
`agent_jobs` table; no goal/result text is returned. Poll while
foregrounded (e.g. every 10–30s while `working`).

```json
{
  "version": 1,
  "working": true,
  "jobs":   [{ "id": "uuid", "botId": "uuid|null", "conversationId": "uuid", "status": "running", "updatedAt": "ISO" }],
  "recent": [{ "id": "uuid", "botId": "uuid|null", "conversationId": "uuid", "status": "completed", "updatedAt": "ISO" }]
}
```

`jobs` = queued/running/waiting_user (max 20, newest first);
`recent` = completed/failed/cancelled in the last 24h (max 10).
Push delivery stays on the existing FCM path (`native_push_tokens`);
this endpoint is the pull/state contract.

## Error codes

| HTTP | code | meaning |
|---|---|---|
| 400 | `invalid_request` | malformed/unknown fields |
| 401 | `unauthorized` | missing/expired Supabase bearer — refresh session |
| 402 | `usage_exhausted` | plan/usage exhausted |
| 403 | `group_mismatch`, `bot_not_in_conversation`, `bot_not_in_group`, `session_not_owned` | ownership mismatch |
| 404 | `bot_unavailable`, `conversation_not_found`, `group_not_found` | not found / not owned |
| 409 | `primary_bot_missing` | finish onboarding / pick a primary bot |
| 409 | `already_in_call` | another live call for this user |
| 409 | `group_empty` | group has no members |
| 500 | `could_not_open_chat` | server could not open the conversation |
| 503 | `voice_paused` | voice kill switch on; chat still works |
| 503 | `livekit_not_configured`, `usage_unavailable` | server dependency unavailable; retry later |
