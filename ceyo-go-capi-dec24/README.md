# Ceyo — Meta CAPI / Purchase measurement GO package — 24 Dec 2026

## Verdict for this slice

**CODE: GO (ready to publish in the batched overlay). LIVE: NO-GO — nothing
below is proven live yet.** No payment was made, no token generated, no
event sent to Meta/GA4 from this pass, no live browser used.

| Claim | State |
|---|---|
| Consent-gated CAPI (Purchase/CompleteRegistration/InitiateCheckout), fbp/fbc, dedup event_ids, settled-order value/currency | Code-ready, unit-tested (below) |
| Test-event code cannot silently persist in production | Code-ready: expiry-window guard (below), unit-tested |
| Direct CAPI token exists in Vercel (`META_CAPI_ACCESS_TOKEN`) | **NO — still missing** (generation failed twice before; Meta-connected CAPI active ≠ direct token) |
| Server test event received in Events Manager | **NO — not done** |
| Purchase proven once in Meta + once in GA4 | **NO — needs Hamza-approved ~54 EGP payment** |
| Attribution SQL applied live | **Unknown here — verify with sql/03 sections 1–2** |

Ad spend stays NO-GO until §5 (test events) AND §6 (real payment gate) pass.

## 0. Apply order

Overlay on top of `ceyo-all-fixes-dec24` + `ceyo-ready-capi-dec24`
(repo `elgiza2/cosmic-momentum-compass` main), single batched publish on
the dedicated Vercel account (hello-95395439, not Lovable). This folder's
`src/` + `sql/` replace the ready-package versions. Env names only are
written here — never paste a token value into chat, code, or this file.

## 1. Bugs fixed in this pass (on top of ready package)

1. **Test-code leak (main fix).** Before: any `META_CAPI_TEST_EVENT_CODE`
   left in Vercel sent every real conversion to the Test tab forever,
   invisible to optimisation. Now the code is honoured **only** with
   `META_CAPI_TEST_EVENT_UNTIL` = ISO timestamp in the future, ≤4h ahead,
   and code matching `TEST…`. Missing/expired/too-far/malformed → ignored,
   event sent as production, warned once in logs. Still delete both env
   vars after testing (§5 cleanup) — the guard is the safety net, not
   permission to leave them.
2. **Token out of the URL.** CAPI access token was in the Graph URL query
   string (log/proxy exposure). Now `Authorization: Bearer` header; tests
   assert token in neither URL nor body.
3. **Wrong-dataset guard.** `META_CAPI_DATASET_ID` ≠ `1474535754148962`
   is refused (`dataset_mismatch`, alerted via caller) unless
   `META_CAPI_ALLOW_DATASET_OVERRIDE=1` (deliberate migration only). A
   typo can no longer silently send conversions to another dataset.
4. **Consent withdrawal wins.** Stored touches no longer count as consent
   when `consent:false` is on record; empty touch objects are not
   consent; billing no longer stores attribution when the browser
   explicitly reports `consent:false`.
5. **CompleteRegistration once, correctly.** Fires on first *consented*
   write (a legacy attribution row without consent flag no longer
   suppresses it forever), still <15 min account age, same
   `event_id=signup-<userId>` as browser → Meta dedupes races.
   Client: attribution guard is set only after server `recorded:true`
   (failed/SQL-missing attempt stays retryable), and consent granted
   after sign-in re-triggers the attempt.
6. **Dodo InitiateCheckout server copy** was missing entirely (Kashier
   only). Now fired with checkout amount/currency + same browser
   `checkoutEventId`.
7. **GA4 purchase hardening.** No GA4 `purchase` push without positive
   value + 3-letter currency + `transaction_id`; once per
   `transaction_id` per browser (refresh/reopen safe); items carry
   `price`/`quantity`.
8. Empty `eventId` refused server-side (`invalid_event_id`).

Already-correct in ready package (audited, unchanged): Purchase only on
settle transition (`settle_payment_order` returns true), value/currency
from settled order row, `event_id=orderId` browser+server, browser
Purchase reads settled row, InitiateCheckout waits for server quote,
fbp/fbc validated, fbc click-time, hashed email/external_id, no IP/UA
from webhooks, Purchase with bad value refused + ops alert, SQL names
`payment_orders.attribution`, `profiles.attribution`, indexes
`payment_orders_attribution_source_idx`,
`profiles_attribution_source_idx`.

Known limits (unchanged): Google Play orders carry no consent record →
no CAPI Purchase, catalogue-USD value; legacy edge webhook
`supabase/functions/kashier-webhook` sends no CAPI (confirm Kashier
webhook points at app `/api/public/kashier-webhook`); Subscribe has no
CAPI copy; server Mixpanel `payment_completed` still consent-independent.

## 2. Tests run here

- `bun test src/lib/analytics/metaCapi.server.test.ts` → **16/16 pass**
  (payload/dedup/hashing, consent gate incl. withdrawal, test-code
  window incl. forgotten-code→production, dataset mismatch, token
  header-only, rejection/network reasons).
- Transpile syntax check OK: `App.tsx`, `routes/api/billing.ts`,
  `lib/observability/client.ts`, `lib/payments/dodo.server.ts`,
  `lib/analytics/metaCapi.server.ts`.
- Not run: full `tsc`/repo suite (overlay, no repo here) — run at publish.
- No live Meta/GA4/payment verification done or claimed.

## 3. Parent-browser step A — generate the direct token (no payment)

Meta-connected CAPI being "active" does **not** give the server a token;
the direct token is still required. It failed twice before — do exactly:

1. business.facebook.com → Events Manager → dataset **Ceyo
   `1474535754148962`** (confirm the id in the URL/settings, not just the
   name — another "Ceyo" dataset would explain failures).
2. Settings → Conversions API → "Generate access token" (direct
   integration). If the button errors: check (a) you have admin/full
   control of the dataset AND the business, (b) a system user exists
   with dataset access (Business Settings → System users → assign
   dataset `1474535754148962` with Manage), then generate from that
   system user; (c) ad-blocker off / fresh profile if the dialog hangs.
3. Copy the token **straight into Vercel** (step B). Never into chat,
   code, screenshots, or this package. If it was ever pasted anywhere,
   regenerate.

## 4. Parent-browser step B — env + SQL + publish

1. Supabase SQL, in order: `sql/01-20261222-attribution-and-cancel.sql`,
   `sql/02-20261224-user-attribution.sql`, then `sql/03-…-verify.sql`
   sections 1–2 (expect 2 columns + 2 indexes). Idempotent.
2. Vercel (dedicated account, production env, server-only, never
   `VITE_`): add **`META_CAPI_ACCESS_TOKEN`** (value from §3).
   Confirm **`META_CAPI_DATASET_ID`** = `1474535754148962` exactly
   (already present per context; a different value now blocks sends).
   Confirm alert env: `ALERT_TELEGRAM_BOT_TOKEN`+`ALERT_TELEGRAM_CHAT_ID`
   or `ALERT_WEBHOOK_URL`. Do **not** set
   `META_CAPI_ALLOW_DATASET_OVERRIDE`.
3. Publish the batched overlay once. Confirm deploy is the new build
   before testing (stale build = false negative).

## 5. Parent-browser step C — test events (no payment)

1. Events Manager → dataset `1474535754148962` → **Test events** tab →
   copy the test code (`TEST…`).
2. Vercel: set **`META_CAPI_TEST_EVENT_CODE`** = that code AND
   **`META_CAPI_TEST_EVENT_UNTIL`** = now + 60 minutes, ISO format
   (e.g. `2026-12-24T16:45:00+02:00`). Redeploy/restart. Without UNTIL
   the code is ignored by design — events will NOT appear in Test tab.
3. Fresh browser profile (no ad-blocker): open
   `web.ceyo.si/?utm_source=test&utm_medium=cpc&fbclid=TESTCLICK123`,
   **accept cookies** in the banner, sign up with a fresh test account.
   - Expect in Test events: **CompleteRegistration ×1, deduplicated**
     (browser + server sources, same event_id `signup-<userId>`).
   - Server log: `[meta-capi] CompleteRegistration signup-… accepted
     (test event)`. No log → check consent accepted, SQL applied,
     token env on the deployed build.
4. Same session: open checkout (Plus monthly), wait for quote.
   - Expect **InitiateCheckout ×1 deduplicated**, value/currency =
     quoted amount (Egypt step-1 ≈ **54 EGP** — see §6 stop rule).
   - Do **not** pay in this step. Close checkout.
5. Negative check (optional, 2 min): reject cookies in another fresh
   profile, sign up → **no** server CompleteRegistration (browser pixel
   also consent-gated). Proves the consent gate live.
6. **Cleanup (mandatory):** delete `META_CAPI_TEST_EVENT_CODE` AND
   `META_CAPI_TEST_EVENT_UNTIL` from Vercel, redeploy/restart, confirm
   env list no longer shows them. Even if forgotten, the UNTIL guard
   stops the leak after ≤4h — cleanup is still required before spend.

## 6. Hamza-approved payment gate (STOP — needs his card approval)

**Do not pay without Hamza's explicit approval for this exact spend.**
Egypt, Plus monthly, intro step 1: expect **≈54 EGP** (EGP equivalent of
$1 at server rate; exact figure = server quote/order row).
**STOP immediately if the sheet/quote shows 350 EGP or 1,078 EGP** (or
any non-step-1 amount) — that is the regular/FX price bug, do not pay,
report the shown amount + country + quote screenshot.

With approval, fresh consented session (UTM/fbclid params as §5, new
test account so intro step = 1), pay step-1 amount once, then verify
ALL — any failure = NO-GO, check `[meta-capi]` logs + ops alert first:

- [ ] Quote = order row = charged amount ≈54 EGP, currency EGP,
      introStep 1 shown before payment.
- [ ] Plan activated (Plus) on the account; subscription period set.
- [ ] Intro step advanced: next quote for same account shows step 2
      ($2 equivalent ≈108 EGP) — proves ladder state moved once.
- [ ] Settle once: `payment_orders` row `status=paid` exactly once;
      sql/03 section 6 duplicate check = 0 rows; webhook replay /
      success-page refresh changes nothing.
- [ ] Meta Events Manager (production, test env removed): **exactly
      one Purchase**, browser+server deduplicated, `event_id` = order
      id, value/currency = order row (≈54 EGP).
- [ ] GA4 (GTM-NBZ77LRT) DebugView/Realtime: **exactly one
      `purchase`**, `transaction_id` = order id, same value/currency;
      `sign_up` ×1, `begin_checkout` ×1. GTM Preview:
      `ceyo_payment_completed` + `purchase` reach the GA4 tag.
- [ ] sql/03 sections 3–5,7: test order shows consent + first/last
      UTM, profile shows first-touch + consent.
- [ ] Cancel/refund path: cancel subscription in settings →
      cancel-at-period-end recorded (or honest email fallback shown,
      not a fake success); refund the test charge via Kashier dashboard
      if Hamza wants the money back, confirm order/refund state — a
      refund must not mint a second Purchase anywhere.

## 7. GO / NO-GO rule

- **GO for ad spend** only when §5 dedup checks pass, test env vars are
  deleted, AND every §6 box passes on the real ≈54 EGP payment.
- Anything else = **NO-GO**: code-ready is not live-proven. Report which
  box failed with the `[meta-capi]` log line / Events Manager state;
  do not spend into an unproven token.
