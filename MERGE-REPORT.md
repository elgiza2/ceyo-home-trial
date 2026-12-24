# Ceyo audit merge 1-4 — ONE publish tree (Dec 24, 2026)
$0. Nothing published, no prod DB, no real payment. Analytics fix = separate later step (per Hamza); existing analytics code preserved, not changed.

## Where
- Tree: /tmp/merge-audit/tree -> symlink to ~/workspace/ceyo-audit-dec24/merge-publish-tree (/tmp is 512M tmpfs, full; tree physically in workspace). node_modules symlinked from source worktree.
- Changed list: /tmp/merge-audit/changed-files.txt — 41 changed/new + 2 deleted vs ~/workspace/ceyo-livekit-worktree (excl node_modules/dist/.output/.netlify/.vercel).
- Separate: /tmp/merge-audit/separate/{frontdesk,shodi} (+READMEs; frontdesk also got SEO robots.txt/sitemap.xml/head-snippet.html). NOT in main tree.
- Cloudflare: /tmp/merge-audit/cloudflare/worker-v2.js (found at ~/workspace/ceyo-publish-worker/worker-v2.js, not in seo zip; sets x-forwarded-host line 21 — REQUIRED at publish for host routing/robots live).

## Key finding: source already contained most of seo+security+qa
Byte-identical to source: ALL seo files except vercel.json; ALL security files incl supabase/config.toml + vercel.json; qa CheckoutSheet/pendingCheckout/AppSumo test. Qa AuthPage/CeyoSettings/AppRoutes.test are strict subsets of source (source = security version + seo refund links + analytics). So the real unapplied package was BILLING + qa patches + qa soft404 aliases. Nothing from seo/security was reverted.

## Conflicts + resolution
1. CeyoSettings.tsx (billing vs qa vs security): base = source/security (cancel-column session guard, referral fallback+validation, claim guard, refund/contact links). Added billing's 2 unique hunks only: paywall "Loading price…" line; `play = provider==="google_play" && isPlayApp()`.
2. AuthPage.tsx (qa vs security): source/security kept (superset: otpVerifyLimit, resend gate, signOut others after reset + qa guards). No change.
3. AppSumoRedeemPage.tsx (billing vs qa): billing version + re-added source analytics (trackOnce appsumoRedeem imports+call). Test = billing.
4. CheckoutSheet.tsx (billing vs qa): billing (checkoutRecovery, account-bound). DELETED src/components/billing/pendingCheckout.ts + .test.ts per billing MERGE-NOTES; grep: zero pendingCheckout refs remain in src/supabase.
5. domains.ts + hostRouting.server.ts (qa vs seo): source already had seo canonical/noindex + a soft404 variant (inline APP_PATH), but it missed qa aliases -> /signup etc would 404 instead of 302. Expanded APP_PATH with qa list (login/signin/sign-in/signup/sign-up/register/reset-password/wallet/referral(s)/contest/g/index/landing/slides/research/preview). domains.ts unchanged (qa isKnownPath not needed; hostRouting is the consumer). Added qa soft404 test snippet to hostRouting.server.test.ts (3 tests).
6. vercel.json (seo vs security): source/security kept — superset (seo host X-Robots headers present + wider CSP + www 301 redirects). Seo version would have regressed CSP/redirects.
7. qa patches: PermissionPromptSheet, __root (on seo base), ceyo-landing.html (fuzz 2, clean), ceyo.css, deferred.css — all applied. domains/hostRouting patches superseded by #5.
8. AppRoutes.test.tsx: source kept (superset: /help /refund /support). Included in test run.
9. supabase/config.toml: security version already == source, kept. Auth changes: localhost removed from redirect allowlist, exact ceyo.si/web/app /auth + /auth/shodi callbacks; OTP expiry/rate/JWT still NOT pinned (hosted, verify in Dashboard before push).

## SQL (tree docs/sql/, NOT applied)
New: 00-verify-readonly, 01-revoke-service-only-rpcs, 02-billing-guards, 03-core-rls, 04-storage, 05-schema-drift-cancel-referral, 20261224-subscriptions-cancel-at-period-end (security); 20261224-billing-webhook-hardening, 20261224-partc-appsumo-redeem-hardening (billing). Qa 20261222-attribution-and-cancel + 20261224-appsumo-redeem-no-downgrade already in tree, byte-identical — deduped.
Overlap: cancel_at_period_end added with `add column if not exists` in 05, standalone 20261224, billing hardening, qa 20261222 — all idempotent; standalone is subset of 05, apply 05 only (security order: 00 verify -> 05 -> 01 -> 02 -> 03 -> 04 storage decision).

## Verification (in tree)
- Relevant tests: 14 files, 320/320 pass (billing set + hostRouting 15 incl new soft404 + AppRoutes + httpsRedirect + mintRateLimit).
- Typecheck: tsc --noEmit exit 0.
- Build: npm run build exit 0 (artifacts removed after).
- Full suite: 11,853 passed / 56 failed, 716/735 files (14.3 min). Baseline pre-merge (security report): 60 failed/23 files; after security fixes 62. No failed file is a changed file except hostRouting.tables.test.ts (2 stale tests expecting 302 for /@scope/pkg and /v1.2/chat — already failing on source soft404 variant, 404 is the intended qa behavior; tests left untouched, update expectations when publishing). Rest pre-existing.

## Remaining known issues (not fixed here)
- H-B2 protected-pages stale-data: cached account renders indefinitely if session read hangs (routeHelpers/authStore) — NOT fixed, needs own test pass (security partB patch).
- SQL not applied: free-subscription RPC + cancel column live errors persist until operator applies (order above); C1/C2/H1-H3 decided by 00-verify output.
- worker-v2 must deploy at publish or host routing/robots won't fire live behind Cloudflare.
- Hosted Supabase auth (OTP expiry/rate/JWT/CAPTCHA), oauth-authorize source, Cloudflare Always-HTTPS: operator verify.
- CSP unsafe-inline remains; refresh token via Shodi intent remains (mint capped + click-gated).
- booking.ceyo.si DNS dead (qa) — Hamza decision, no links point to it.
- frontdesk/shodi separate deploys required; shodi index apply to real source, not overwrite.
- Real $1 payment / 3DS / OTP live: NOT RUN — STOP per Hamza.
- SQL order warning (see /tmp/merge-audit/SQL-AND-STEPS.md): do NOT apply in filename order; qa 20261224-appsumo-redeem-no-downgrade is older subset of billing partc redeem_gift_card — applying qa after billing regresses expiry/revoke/rate-limit. Billing partc must win/last for that function.

## Analytics / conversion events (Dec 24, after merge — $0, no publish, no real payment/redeem)

Note: the source worktree already contained most of the SEO analytics package
(marketingTags loader wired into landing/pricing/locale/countries/guides/compare,
GA4 canonical mirror in observability/client.ts, appsumo_redeem call, Meta SPA
PageView, signup not gated on Mixpanel token). This pass verified that wiring
and fixed the remaining gaps:

### IDs / consent (unchanged source of truth)
- GTM `GTM-NBZ77LRT`, Meta dataset `1474535754148962`, Clarity `ythzqtrpnz` —
  exact IDs from app root `src/routes/__root.tsx`; static loader
  `src/lib/analytics/marketingTags.ts` reuses them (no invented IDs, secondary
  Meta dataset stays env-gated off by default).
- Consent: same keys (`megsy_cookies_accepted` / `ceyo_analytics_consent`),
  nothing loads before explicit accept, reject/DNT/Android-WebView = no tags,
  fixed banner on static pages (Arabic copy on ar pages). CSP already allows
  inline + googletagmanager/connect.facebook.net/clarity.ms.
- No double-fire: `withMarketingTags` idempotent; static loader skips if fbq /
  gtm.js already present in the document (app-root case); one PageView +
  ceyo_page_view per static document; SPA PageViewTracker skips first view.

### Fixes in this pass
1. `src/lib/analytics/metaPixel.ts` — purchase/funnel guard no longer consumed
   before delivery: if fbq absent, event queues and retries (500ms, 60s, +
   consent-accepted event); consent withdrawal drops queued events; dedupe by
   eventId/dedupeKey (transaction id for Purchase).
2. `src/lib/observability/client.ts` — track() creates dataLayer when GTM not
   yet loaded (consented only) so sign_up/purchase queue instead of being
   lost; GA4 `purchase` deduped once per transaction_id (sessionStorage),
   transaction_id from payment_id (no `payment:` prefix), items[] from
   plan||tier; appsumo_redeem carries attribution. Canonical events emitted
   alongside ceyo_*: sign_up, begin_checkout, purchase, appsumo_redeem.
   WARNING: if GTM container also maps ceyo_* -> GA4, remove that mapping or
   conversions double-count (verify GTM Preview).
3. `src/components/billing/CheckoutSheet.tsx` — begin_checkout/InitiateCheckout
   now wait for the server quote (real value+currency; was valueless quote
   race), plan included; purchase passes plan + payment_id, Android catalogue
   USD value. Firing points unchanged: signup SIGNED_IN <10min (App.tsx),
   checkout sheet, server-verified done(), AppSumo redeem success.
4. `src/pages/ceyo/AppSumoRedeemPage.tsx` — appsumo_redeem once-key
   plan:current_period_end (stacked codes count, same success dedupes; never
   the code).
5. `src/lib/analytics/marketingTags.ts` — MegsyAndroid exclusion + app-root
   double-load guard + Arabic banner (above).

### Tests / build evidence
- New: marketingTags.test.ts (IDs/consent gates, idempotent insert, served
  landing+pricing+ar HTML contains each ID once + banner), metaPixel.test.ts
  (queue-until-fbq, guard unconsumed, dedupe, no-consent, withdrawal drop);
  client.test.ts +2 (GA4 canonical set + purchase-once + dataLayer queue;
  sign_up without Mixpanel token).
- Relevant: 8 files 48/48; wider analytics/static set 13 files 125/125.
- tsc --noEmit exit 0; npm run build exit 0. Static HTML is server-rendered
  per request (not in dist): built server chunk
  .output/server/_ssr/marketingTags-*.mjs contained GTM/Meta/Clarity/banner
  strings; served-HTML evidence is the landingResponse test. Artifacts removed.

### Still needs live verify (after publish, no real money without Hamza)
- curl ceyo.si/ + /pricing contain IDs (SQL-AND-STEPS §4); browser: no
  GTM/Meta/Clarity network calls before cookie accept, banner shows once,
  accept -> PageView once, no duplicate dataset.
- GTM Preview / GA4 DebugView: sign_up, begin_checkout (value/currency/items),
  purchase (transaction_id) fire once; confirm GTM does NOT also map ceyo_*
  (double-count) and GA4 config tag exists in container.
- Meta Test Events: PageView static + SPA nav, Purchase eventID = order id.
- Env: VITE_META_SECONDARY_DATASET_ID empty, VITE_MIXPANEL_TOKEN present.
- Known un-fixed (out of this pass): signup >10min email-confirm window,
  Dodo server-side payment event, Play purchase id not per-transaction,
  in-app gift redeem has no analytics event.
