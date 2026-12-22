# GO / NO-GO — payment, agent, observability, code distribution (Dec 22, 2026)

Scope of this pass: local code only. Nothing published, no codes
distributed, no payment made, no live database touched, Dodo not
re-enabled, no new prices/limits.

## Verdict: still NO-GO for paid/global launch; code-side gaps below are closed

## Closed in code this pass

### Payment (Kashier; Dodo stays paused, no invented provider)
- Ambiguous card outcome (lost/unknown Kashier response after an order
  exists) now polls the existing order with a clear "payment pending —
  do not pay again" state instead of inviting a second payment
  (`classifyCardOutcome` in `kashierCard.ts`, `CheckoutSheet.tsx`).
  Only an explicit Kashier FAILURE is shown as a decline ("this attempt
  was not charged").
- Wallet request-to-pay network failure returns the pending order for
  polling instead of an error that could send a second request the user
  approves twice; explicit failure only fails a still-pending order
  (never overwrites a raced paid order).
- Webhook SUCCESS with amount/currency mismatch no longer marks the
  order failed (that invited double payment); it stays pending for
  manual review/refund and raises a Sentry server error. Settlement
  itself remains atomic and once-only in `settle_payment_order`
  (pending/failed → paid, replay returns false).
- Non-Egypt EGP-charge disclosure already existed before card entry and
  was verified in `CheckoutSheet` (charged in EGP via Kashier, bank
  converts, catalogue price shown). Vodafone Cash stays Egypt-only.
- Refund: there is still no refund API/UI. Honest path today is manual
  (Kashier dashboard refund + manual subscription adjustment + email
  confirmation). Do not promise self-serve refunds until built/proven.

### Observability (code wired, keys absent — no live arrival claimed)
- Server-truth Mixpanel events at real success points, fail-soft,
  metadata only (sanitizer strips content/secrets/emails):
  `checkout_started` on Kashier order creation,
  `payment_completed` only when settlement transitions the order
  (deterministic `$insert_id` per order; webhook replays/polls cannot
  double-count), `first_task` on a completed agent turn with a real
  answer, `signup_completed` on server-side Telegram account creation.
  Web OTP signup has no server hook in this repo and remains client
  `trackOnce` until a Supabase auth webhook exists.
- Digest verified locally with no keys: prints "not configured" per
  tool and exits 0 (`scripts/observability-digest.mjs`).
- Activation (names only, no values): Mixpanel pool provider
  `mixpanel` + `MIXPANEL_TOKEN` (server) and `VITE_MIXPANEL_TOKEN`
  (browser); Langfuse pool `langfuse_public`/`langfuse_secret` or
  `LANGFUSE_PUBLIC_KEY`/`LANGFUSE_SECRET_KEY` (+ optional
  `LANGFUSE_HOST`, `LANGFUSE_SAMPLE_RATE`); Sentry `SENTRY_DSN` +
  `VITE_SENTRY_DSN`, digest needs `SENTRY_AUTH_TOKEN`/`SENTRY_ORG`/
  `SENTRY_PROJECT`. Then verify one real event/trace/error arriving in
  each dashboard before calling any sink active. Full steps:
  `docs/observability.md`.

### Agent / providers (verified current state first)
- Already fixed in earlier rounds and re-verified: tool timeout aborts
  via AbortSignal (not bare Promise.race abandonment), `find_tools`
  reports already-available tools separately, tool degradation is
  bounded (full → core → none, re-escalates only after 8 steps),
  usage charge/record failures fail closed after 2 consecutive errors.
- Fixed this pass: `run_code` now propagates the tool abort signal into
  the E2B sandbox fetch (cancel/timeout actually stops it; outcome
  reported as unknown, not assumed), and the providers-down degraded
  retry stamps the degradation step so tools do not instantly
  re-escalate into the same failure.

### Gift-code distribution readiness (code/SQL only, nothing distributed)
- Verified in `docs/sql/20261222-review-loop-hardening.sql`:
  Plus gift on active Pro/Ultra extends time on the higher plan (no
  downgrade of plan/interval/provider), 3 redemptions per rolling
  30 days, card row locked `FOR UPDATE` + paid-status checks make
  reuse atomic.
- Fixed this pass: per-account advisory lock closes the concurrent
  race around the 3/30-day count; equal-rank yearly rows keep their
  yearly interval/provider against a monthly gift or monthly purchase.
- This SQL is still a documented file, not a live migration: applying
  it live (and verifying with a self-account test) is a pre-distribution
  gate. Do not distribute codes widely before that.

## Needs live proof (cannot be closed from code)
1. Real Kashier payment end-to-end — see proof steps below.
2. OTP signup → onboarding → first task timing on a real phone/browser.
3. Real chat quality/outage rate with production provider keys.
4. Android device behaviour (Play suspended; sideload APK unproven).
5. Mixpanel/Langfuse/Sentry event arrival after keys are set.
6. Hardening SQL applied live + RLS/isolation self-account tests.

### Proof steps for one real EGP 350 payment (only with Hamza's approval)
1. Hamza approves spending EGP 350 (or 175 with the first-month 50%
   offer — note which) on his own account/card or Vodafone Cash.
2. Buy Plus monthly from Egypt checkout; complete 3DS / wallet approval.
3. Verify: webhook received and signature-valid, order `paid` exactly
   once, subscription row active with correct period end, plan visible
   in Settings, receipt/charge amount matches the quote (350/175 EGP).
4. Replay safety: resend/observe duplicate webhook or refresh — no
   second charge, no double period extension.
5. Failure path: one declined attempt shows the honest decline message
   and creates no subscription; pending state never invites re-payment.
6. Refund path: refund that same payment via Kashier dashboard and
   confirm money returns and the subscription is adjusted manually.
7. Only then repeat once for a non-Egypt card (EGP charge disclosure →
   bank conversion) before any non-Egypt paid marketing.

## Needs Hamza's decision
1. Plus vs Free daily-limit economics (Plus/Pro currently do not lift
   the felt daily limit above Free) — no limits changed in this pass.
2. International payment provider (Dodo paused; non-Egypt = Kashier
   EGP card only) or explicit Egypt-first geo-limiting of paid spend.
3. Card approval for Sentry / Future AGI activation if their accounts
   demand a card (do not enter a card without his explicit approval).
4. Approving the EGP 350 live payment proof above, and applying the
   hardening SQL live before wide free-code distribution.
