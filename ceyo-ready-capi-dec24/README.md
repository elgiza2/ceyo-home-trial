# Ceyo — CAPI / Purchase / Attribution lane — 24 Dec 2026

**Lane verdict: NO-GO for ad spend until the operator checklist below is done live.**
Code is ready; what remains is token + SQL + publish + one real $1 test
purchase (Hamza approval first). Nothing in this package was published,
paid, or sent to Meta from here.

**Apply order:** this folder is an overlay ON TOP of
`ceyo-all-fixes-dec24.zip` (which already contains the first CAPI cut).
Apply all-fixes first, then copy these files over the repo
(`elgiza2/cosmic-momentum-compass` main), then the single batched
publish (Vercel hello-95395439, not Lovable). `src/App.tsx` and
`src/lib/analytics/attribution.ts` are based on the worktree (all-fixes
does not touch them); the rest replace all-fixes versions.

## What was already fixed before this lane (verified in code)
- UTM + gclid/fbclid/ttclid/msclkid capture, sanitized, first-touch
  immutable, `.ceyo.si` cookie 90d, consent + DNT gate, serveLanding echo.
- Browser Pixel Purchase/InitiateCheckout with eventID + once guards;
  GTM-NBZ77LRT dataLayer with GA4 sign_up/begin_checkout/purchase/
  appsumo_redeem; Mixpanel server payment_completed with
  `payment:<orderId>` insert_id on the settle transition only.
- First CAPI cut in all-fixes: `metaCapi.server.ts` no-op without
  `META_CAPI_ACCESS_TOKEN`, wired into `trackPaymentCompleted`,
  test-event env support, order/profile attribution SQL (unapplied).

## What this lane fixed (new)
1. **Consent gate on CAPI** — the old code sent hashed email to Meta
   even for buyers who never consented. Now Purchase/CompleteRegistration/
   InitiateCheckout fire server-side only with consent on record
   (stored attribution touches, or explicit consent flag + `_fbp`/`_fbc`
   captured in the browser where DNT is visible; renewals fall back to
   the signup consent record on the profile).
2. **fbp/fbc + click-time fbc** — `_fbp`/`_fbc` cookies are captured at
   checkout/signup, validated server-side, stored in the attribution
   jsonb; rebuilt `fbc` uses the fbclid landing time, not purchase time.
   Hashed `external_id` (user id) and `content_ids` added. IP/UA
   deliberately not sent from webhooks (provider IP would hurt matching).
3. **Signup attribution actually written** — new authenticated
   `record_attribution` billing action writes `profiles.attribution`
   (first-touch immutable, last-touch refresh on login) and fires CAPI
   CompleteRegistration once for genuinely new accounts (<15 min,
   server-checked). Browser CompleteRegistration now sends
   `eventID=signup-<userId>` so browser+server dedupe (before: no
   eventID, would have double-counted).
4. **InitiateCheckout CAPI** — fired at order creation with the same
   checkout event id the browser used, priced from the order row.
   Browser InitiateCheckout/begin_checkout now wait for the server
   quote (before: fired on mount with empty value/currency).
5. **Dodo settle event** — Dodo previously settled with no server
   payment event at all; now uses the same `trackPaymentCompleted`.
6. **Browser Purchase/GA4 value = settled order row** (own-row read,
   quote fallback) so dedup copies agree; GA4 `transaction_id` is the
   bare order id (was `payment:<id>`), GA4 items built from tier.
7. **AppSumo** — once-key per account+plan (was per plan per browser,
   suppressing later redeemers); GA4 appsumo_redeem gets a stable
   transaction_id, still valueless (paid off-platform; no fake purchase,
   no Meta event).
8. **Failure visibility** — CAPI failures log event name/id + Meta error
   code only (no PII/token/payload) and raise a throttled ops alert via
   `alert.server.ts` (needs `ALERT_TELEGRAM_*` or `ALERT_WEBHOOK_URL`).
   Purchase with missing/invalid value/currency is refused + alerted
   instead of teaching value optimisation ~0. Unset token logs once,
   no alert (known operator step).
9. **SQL verify** — `sql/03-…-verify.sql` read-only checks: columns,
   indexes, paid-order attribution/consent coverage, signup coverage,
   duplicate-paid-order sanity.

## Known limits (not fixed here, by design or blocked)
- **Google Play value** is catalogue USD, not the $1/$2/$6 intro phase
  actually charged (Play API line items here don't expose phase price).
  Play orders also carry no consent record, so CAPI Purchase is skipped
  for them until an in-app consent capture exists. Do not optimise Meta
  campaigns on Play revenue from this dataset.
- **Legacy edge webhook** `supabase/functions/kashier-webhook` settles
  the old `kashier_orders` table and sends TikTok only, no Meta CAPI.
  Operator must confirm Kashier's configured webhook is the app
  `/api/public/kashier-webhook` (payment_orders); if the edge function
  still receives live traffic, its purchases are invisible to Meta.
- Server Mixpanel `payment_completed` still fires regardless of
  consent (pre-existing, metadata only). Flagged, not changed here.
- Subscribe browser event has no CAPI copy (Purchase is the optimised
  event; adding Subscribe server-side is optional later).

## Operator checklist (exact order)
1. **SQL** in Supabase (project from all-fixes README), in order:
   `sql/01-20261222-attribution-and-cancel.sql`, then
   `sql/02-20261224-user-attribution.sql`, then run
   `sql/03-20261224-capi-attribution-verify.sql` sections 1–2
   (expect 2 + 2 rows). Both DDL files are idempotent.
2. **Meta token (operator, in Events Manager):** dataset
   `1474535754148962` → Settings → Conversions API → generate access
   token (system user with dataset access). Never paste it in chat/code.
3. **Vercel env (server only, never `VITE_`):**
   `META_CAPI_ACCESS_TOKEN` = token from step 2.
   Optional: `META_CAPI_DATASET_ID` (only if dataset changes),
   `META_CAPI_TEST_EVENT_CODE` = code from Events Manager → Test events
   tab (step 5 only; **remove before real spend**).
   Confirm alert env exists: `ALERT_TELEGRAM_BOT_TOKEN` +
   `ALERT_TELEGRAM_CHAT_ID` or `ALERT_WEBHOOK_URL`.
4. **Publish** the batched overlay once (all-fixes + this lane).
5. **Test events:** with `META_CAPI_TEST_EVENT_CODE` set, open
   web.ceyo.si in a fresh browser profile, accept cookies, visit with
   `?utm_source=test&utm_medium=cpc&fbclid=TESTCLICK123`, sign up with a
   test account → Events Manager Test events must show
   CompleteRegistration browser+server **deduplicated** (one event,
   both sources). Open checkout → InitiateCheckout deduped with the
   quoted value/currency. Then remove `META_CAPI_TEST_EVENT_CODE` and
   redeploy/restart so production events are not hidden in the test tab.
6. **Real $1 verification (only after Hamza approves the spend):**
   fresh consented session with UTM/fbclid params → sign up → pay the
   $1 intro month (Egypt: EGP equivalent; expect the exact order-row
   amount). Verify ALL of:
   - Events Manager: exactly **one** Purchase, browser+server deduped,
     value/currency = order row, event_id = order id.
   - GA4 DebugView/Realtime: one `purchase`, `transaction_id` = order
     id, same value/currency; `sign_up` and `begin_checkout` once each.
   - GTM Preview: `ceyo_payment_completed` + `purchase` reach GA4 tag.
   - SQL verify file sections 3–6: test order shows consent + UTM,
     profile shows first-touch, duplicate check returns 0 rows.
   - Refresh the success page / replay: still one Purchase everywhere.
7. **GO for spend only when step 6 passes end to end.** Any failure:
   check server logs for `[meta-capi]` lines and the ops alert channel
   first; do not spend into a broken token.

## Tests run here (scratch = worktree + all-fixes + this lane)
- `metaCapi.server.test.ts` 13/13 (new), `attribution.test.ts` 9/9,
  `consent.test.ts` 6/6, `alert.server.test.ts` 3/3.
- `billing.test.ts` 54/54, `AppSumoRedeemPage.test.tsx` 11/11,
  `billingWebhookLogic.test.ts` 35/35.
- `tsc --noEmit`: no errors reported in changed files before the
  110s cutoff (full run not completed here; run at publish).
- No live Meta/GA4/payment verification was done or claimed.
