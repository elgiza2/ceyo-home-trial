# Ceyo ⇄ Shodi — one account, both subscriptions

Decided Dec 17, 2026: **a Ceyo subscription gives Shodi Plus free, and a
Shodi Plus subscription gives Ceyo Plus free, with one unified account.**
No secrets are in this document; every credential stays in its existing
server-side store (Supabase Auth, Lovable/Vercel env, Play service account).

## The unified account

The account is the **Ceyo account** (Supabase Auth). Shodi never creates its
own account system: it signs the user in through the Ceyo auth gateway and
keeps the returned device session on the phone.

### Auth gateway (sign in / register from Shodi)

1. Shodi opens a browser tab:
   `https://app.ceyo.si/auth?mode=signup&redirect=/auth/shodi`
   (email, password, OTP and Google all work there; new users register a
   Ceyo account directly.)
2. After sign-in the user lands on `https://app.ceyo.si/auth/shodi`, which
   calls `POST /api/cross/device-session` with the fresh session and returns
   to the app through an explicit-package Android intent:
   `intent://auth/callback?access_token=…&refresh_token=…&expires_at=…&email=…&plan=plus|free&ceyo_tier=…#Intent;scheme=si.ceyo.waneesa;package=si.ceyo.waneesa;end`
   Only `si.ceyo.waneesa` can receive that intent.
3. Shodi stores the session on device, refreshes it against Supabase Auth
   before expiry, and sends the access token as `X-Ceyo-Access-Token` to its
   own proxy and as `Authorization: Bearer …` to the endpoints below.

## Endpoints (app.ceyo.si)

All responses are `Cache-Control: no-store`. Auth is always the user's own
Ceyo access token: `Authorization: Bearer <access_token>`.

### `GET /api/cross/entitlement`

What the signed-in account unlocks in both apps.

```json
{
  "userId": "…",
  "ceyo":  { "tier": "plus | pro | ultra | null", "paid": true },
  "shodi": { "plus": true, "source": "ceyo_plan | shodi_purchase | null" },
  "expiresAt": "2027-01-17T00:00:00.000Z"
}
```

Rules: any active paid Ceyo plan (Plus/Pro/Ultra, including the 7-day Plus
trial) ⇒ `shodi.plus = true`. Free/expired ⇒ false. `401` when signed out,
`503` when the entitlement cannot be read (fail closed, never a guessed
unlock). `POST` behaves the same as `GET`.

### `POST /api/cross/shodi-purchase` (vice versa)

Body: `{ "purchaseToken": "…", "productId": "plus_monthly" | "plus_yearly" }`
(`productId` optional). The purchase is verified server-side against the
Google Play Developer API for package `si.ceyo.waneesa`; only
`plus_monthly`/`plus_yearly` in ACTIVE, IN_GRACE_PERIOD, or CANCELED-until-
expiry count, and a pending purchase is acknowledged server-side.

On success it grants **Ceyo Plus free until the Play period ends**
(`subscriptions` row, provider `shodi_play`) and returns
`{ ok, granted, productId, expiresAt, ceyo, shodi }`. It is idempotent —
call it after every purchase, restore, and app launch; renewals extend the
grant. It never clobbers a live equal/higher Ceyo plan bought elsewhere and
never shortens a longer paid period (`granted: false` then, access already
covered). Errors: `400 invalid_purchase`, `401 unauthorized`,
`402` with `code` = `purchase_not_verified | purchase_not_active |
product_not_plus | product_mismatch`, `503 play_not_configured` when the
Play service account is not configured server-side, `503 unavailable`.

### `POST /api/cross/device-session`

Gateway-only handoff described above. Requires a session issued in the last
20 minutes; returns `{ userId, email, accessToken, refreshToken, expiresAt,
ceyo, shodi, entitlementExpiresAt }` — a separate refreshable session for
Shodi so neither app rotates the other's refresh token.

## Shodi proxy

The Shodi proxy honors the same unlock: when the app sends
`X-Ceyo-Access-Token`, the proxy asks `GET /api/cross/entitlement`
(server-to-server, 5-minute cache) and applies the Plus limit when
`shodi.plus` is true — even without a Play purchase. A verified Play
purchase still unlocks Plus on its own. `POST /v1/plan/verify` on the proxy
reports `source: "ceyo_plan" | "shodi_purchase" | null`.

## Pricing copy

Ceyo pricing (landing + `/pricing`, EN/AR) states every paid plan includes
Shodi Plus free; Shodi's subscription screen states Shodi Plus includes a
Ceyo subscription and that a Ceyo subscription unlocks Shodi Plus free.
Prices are unchanged: Ceyo Plus $20 / Pro $60 / Ultra $120 a month;
Shodi Plus $4.99/month, $29.99/year.

## Operator checklist (no values here)

- Publish the Ceyo package (GitHub extract + Lovable publish) so
  `/auth/shodi` and `/api/cross/*` are live on app.ceyo.si.
- The Play service account already used for Ceyo billing must also have
  access to the `si.ceyo.waneesa` app in Play Console, or
  `/api/cross/shodi-purchase` answers `play_not_configured` /
  `purchase_not_verified` (fail closed).
- Deploy the Shodi proxy update and ship the Shodi build with the gateway
  sign-in; then live-test: Ceyo paid account ⇒ Shodi Plus limit, and a
  license-tester Shodi Plus purchase ⇒ Ceyo Plus on the same account.
