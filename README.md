# Ceyo

## Current work (Dec 24, 2026)

- P0/P1-1/P1-2 security integration completed (local, not published):
  fill_vault in the agent loop now goes through vaultFill.server (strict
  registrable-domain match against the browser page's actual host,
  expected_host re-checked in the fill evaluation; the permanent
  password needs an exact-host confirmation card every fill, no Always
  allow, secret never in the stored payload). DOM-blocked browser
  actions (real element classified in directBrowser) are handled in the
  loop: secret fields refused, consequential elements carded for the
  page's actual host and re-run approved only on an Always-allow grant.
  Egress taint: after a sensitive read (vault/memory/documents/
  Telegram/wallet/connected accounts/signed-in page) run_code and
  http_request need an approval card (egressPolicy.egressGateFor, wired
  into execOne; resumed slices inherit taint from the tool ledger), and
  a data-carrying GET (query/headers/long token-like path) is carded in
  extraTools too — a plain public GET stays ungated. One canonical
  httpApprovalSummary (egressPolicy, names/shape only, never values);
  approval cards from any tool pause the turn and reach the model as a
  bare wait instruction. Verified: focused vitest 301/301 (17 files:
  egress/vault/strict-domain/DOM/extraTools-egress + approval, browser
  rules, directBrowser, agentLoop x5), `npx tsc --noEmit` clean.
  NOT live until published; real sign-in/approval flows still need a
  live check after publish.
- Chat-entry loop fixed (local, not published): a guest at web.ceyo.si "/"
  was bounced to /pricing by ProtectedRoute, pricing Start led back to
  /welcome, and WelcomeGate treated a stale cached session
  (megsy_last_user_id / stored token) as signed-in and bounced to "/"
  again — / -> /pricing -> /welcome -> / forever, never signup/chat.
  Guests now go to the guest entry (signup; first visits still rewrite to
  /welcome in spaBoot), WelcomeGate waits for the real auth answer when a
  cached session exists (8s guest fallback on a hung read), pricing/
  landing Start links use requestHostOrigin so behind the Cloudflare
  proxy they point at web.ceyo.si/welcome instead of the deployment
  host, and in-app Upgrade buttons go to /settings/plans instead of the
  server-only /pricing (react-router bounced it home). Verified: focused
  vitest 91/91 + related suites (2 pre-existing hostRouting.tables
  soft-404 failures untouched), tsc clean. NOT live until published.
- SEO pass (local, not published): "/" now server-renders h1/copy/links +
  canonical https://ceyo.si/ (ClientOnly fallback, same pattern as legal
  pages) instead of an empty app shell; /docs and /docs/<slug> are real
  TanStack routes with unique title/description/canonical and full text in
  server HTML (catalogue in src/pages/docs/catalogue.ts); /pricing
  canonicalises to itself and /en/pricing left the sitemap; new /refund
  page (same refund text as subscription-terms §5, /refund-policy 301s to
  it) added to sitemap/llms.txt; JSON-LD lowPrice is the visible $1 intro
  month one (Egypt EGP 350 regular Plus unchanged); vercel.json sends
  X-Robots-Tag noindex for web/app/telegram/computer hosts. Live root/docs
  shells also need the Cloudflare worker to set x-forwarded-host
  (worker-v2) so host routing/robots see the real host. Verified: targeted
  vitest suites + production build; NOT live until published and re-curled.

## Current work (Dec 23, 2026)

- Intro ladder replaces the free trial (owner Dec 23, 2026; local, not
  live): the 7-day free Plus trial is removed everywhere (settings card,
  start_trial rejects, trial emails/notifications deleted; cancel_trial
  remains only for already-active legacy trials). Monthly subscriptions
  now cost $1 (month 1), $2 (month 2), $6 (month 3), then the regular
  price ($20/$60/$120; Egypt EGP 350/1,050/2,100) from month four, on
  every tier; yearly/gifts are never discounted. The step is atomic in
  `subscription_intro_step`/`create_kashier_ladder_order`
  (docs/sql/20261223-intro-ladder-1-2-6.sql — apply SQL first, checkout
  fails closed until it exists); Google Play mirrors it as offer
  `intro-ladder-1-2-6usd` (three P1M phases; operator must create/
  activate it and deactivate `first-month-1usd`). Copy in pricing,
  settings, checkout, landing, countries, compare, guides, terms,
  llms.txt and all bundled locales shows the full ladder before payment.

- Chat failure note fixed (local, not live): the generic Arabic
  "حصلت مشكلة عندي ومقدرتش أكمل الرد ده" no longer covers every
  failure. `chatReplyFailure.ts` classifies daily-limit / provider
  quota / overload / connection / context-too-long / empty-answer /
  task-too-big / refusal / usage-check with a named Arabic/English
  note, and "say continue" is only promised when continuing can
  resume. `/api/ceyo-chat` also silently auto-retries once on a
  transient failure (connection/overload/empty/usage-check) that
  happened before any tool call or visible text, so a hiccup never
  reaches the user and no external action can duplicate. Verified:
  chatReplyFailure + chatFailure + usage tests 38/38, full
  `tsc --noEmit --skipLibCheck` clean. NOT live until published and
  a real chat on the domains is proven.

## Current work (Dec 22, 2026)

- Four parallel review rounds (Dec 22 night, local only, NOT published;
  prices untouched $20/$60/$120 + Egypt EGP 350/1,050/2,100, 7-day Plus
  trial no card): auth/session/isolation — telegramAuth anon key now
  matches the project URL, explicit sign-out blocks Telegram auto
  re-login (deleted accounts no longer resurrect), unified sign-out
  clears previous-account caches, MFA gate on every entry path (any
  non-aal2), non-TOTP factors fail honestly, account-switch races in
  profile/onboarding caches owner-bound, Telegram-native accounts can
  delete; chat/agent reliability — background unknown-effects count is
  fail-closed, stored job results redacted, truncated tool calls never
  execute via prefetch, abort-aware backoff, provider body read bounded
  (30s), client header timeout no longer kills the saved-reply wait;
  payments — Vodafone Cash rejected server-side outside Egypt, false
  cancel success removed, Kashier PAID/DECLINED webhook states settle,
  gift checkout disclosure honest (EGP outside Egypt), trial price by
  billing country not language, plan cache invalidated after
  payment/redemption, cancel state survives reload, trial users can buy
  Plus on /developers; public surface — 7-day trial sentence on country
  pricing (15 languages), dead brand links fixed, Arabic RTL
  letter-spacing guard, landing skip link + localized nav/download
  labels, touch targets ≥44px, AA contrast fixes, official favicon set
  on compare/guides/countries, llms dedupe. Verified locally: auth
  ~228 focused tests, agent/chat 408/408, payments 647/647, public
  surface 1176/1176, sitemap guard 2/2, full `tsc --noEmit` clean.
  NOT verified live: deployment, SQL application, OTP arrival, chat
  without outage on domains, gift-code redemption showing Plus, one
  real Kashier EGP 350 payment, device/Windows passes. Live pricing/
  llms still show the old "own computer per bot" claim until this
  package is published. Package: `ceyo-rounds-dec22-night.zip`
  (cumulative over the rounds-more manifest).

- Android/Windows/pairing/voice/integrations/notifications review pass
  (Dec 22 evening, local only, NOT published, no Play upload): voice
  phone fast-path no longer hijacks general search/writing asks
  ("ابحث لي عن الطقس", "اكتب لي قصيدة") to the phone runner — search/
  type need explicit phone/app context or a phone chain; the worker
  watchdog stays broad for reply-always while execution stays strict;
  raw runner/DB errors are never spoken aloud (friendly mapped lines,
  raw kept redacted in message metadata). Desktop pairing code
  creation retries on code_hash collisions and drops expired rows
  (900k code space + permanent rows made creation fail at random);
  pair route accepts agentVersion/agent_version. Android 1.7.13
  source: CeyoNative bridge + mic/camera + session capture + shell
  injection are Ceyo-host-only (external pages in the WebView could
  call purchase/notify/clearSession or take the mic); FCM push
  service + native reminders implemented in source (were silent
  no-ops), google-services plugin conditional on the real
  google-services.json. Electron bridge 2.0.3 source: shell-injection
  fixes (execFile, PowerShell -EncodedCommand), web_navigate http(s)
  only, approval dialog shows path/text, partition permission
  handlers, polling generation + fetch timeouts, stored serverUrl
  host validation, Google sign-in supabase.co leg stays in-app.
  Verified locally: focused vitest 728/729 before the watchdog split,
  then agent-worker+phoneFastPath+voicePhase4 45/45; `tsc --noEmit`
  clean; Electron node tests 10/10; all canonical Android Java
  compiles with javac vs android-36 + AARs. NOT verified live:
  computer.ceyo.si DNS, desktop pairing tables, FCM config/service
  account, NSIS build/signing, real-device Android pass (ANR/
  sign-in/voice/billing/push), Play suspended.

- Agent/providers/background/memory/privacy review pass (Dec 22 evening,
  local only, NOT published, prices untouched $20/$60/$120 + Egypt from
  EGP 350, 7-day Plus trial no card, no token numbers/3-day trial in
  public copy — re-grepped clean): Keiki/WhatsApp webhook is now
  fail-closed (503 when KEIKI_WEBHOOK_SECRET is missing, constant-time
  plain-secret compare, empty secret never verifies — it previously
  accepted forged inbound messages for any linked phone); secret
  redactor now covers ceyo_live_/sk_live_/gsk_/whsec_-style keys and
  Arabic password labels before persistence/model; fetchPublic has a
  30s whole-chain timeout (approved http/webhook + RSS callers passed
  no signal); app_metadata writers (memory toggle, bot-profile,
  Composio OAuth map, auto-approve lists, integration permissions)
  refuse/skip on a failed user read instead of overwriting the sealed
  wallet/permissions with a near-empty object; integration read-only
  classification treats money/state verbs (PAY/TRANSFER/SUBSCRIBE/…)
  behind a read verb as approval-required. Verified locally: focused
  suites 44/44 + 189/189, `tsc --noEmit` clean. NOT verified live:
  WhatsApp secret presence in the pool (webhook now 503s until it
  exists), real provider/payment/background runs. Verdict stays NO-GO
  for wide distribution until live proof.

- Claims/UI audit pass (Dec 22, local only, NOT published): Arabic landing
  row no longer claims phone calls ("كلام بالصوت" in the app); desktop
  composer radius is the specified 18px in both desktop sheets (was
  20px/14px overrides); SEOHead brand is "Ceyo" (was "Ceyo SI"); country
  pages: raw data (47 files) and the serve-time cleaner now drop the
  "000" number-stripper remnants (incl. Romanian token/card-trial copy
  and Slovenian card-charged copy) and rewrite phone-call and
  separate/dedicated-computer-per-bot claims to voice-in-app / cloud
  workspace across the generated languages, with completeness guards.
  Prices unchanged ($20/$60/$120, Egypt from EGP 350, 7-day free Plus
  trial no card visible on landing/pricing/paywall). Verified locally:
  focused suites 214/214 (landing, countries, consent, cookie banner,
  sitemap), `tsc --noEmit --skipLibCheck` clean. NOT verified live:
  nothing published; onboarding remains English/LTR-only and requires
  age (RPC arg), app-wide pink accent options remain user-selectable
  (desktop frame itself is black/white with red-orange accent only).

- Security review pass (Dec 22, local only, NOT published, prices
  untouched $20/$60/$120 + Egypt EGP 350/1050/2100): Edge Functions now
  enforce the MFA gate (`supabase/functions/_shared/mfaGate.ts`) at every
  getUser site — agentsky, anything-api, media-image/video/poll,
  subscription-manage reject aal1-on-MFA-account, chat-alibaba/chat-fast
  downgrade it to guest; legacy Megsy checkout Edge Functions
  (dodo-checkout, kashier-checkout, kashier-direct-order,
  kashier-applepay-session — stale $7/$15 catalogue, self-selectable
  trial/winback slots, no current client) return 410, checkout is
  /api/billing only; edge kashier-webhook pins signed
  merchantOrderId+status and checks amount/currency against the order
  before settling; dodo-webhook enforces the 5-minute Standard Webhooks
  replay window + constant-time compare; operator/cron secret compares
  are constant-time (operatorAuthorization, kashier-renewals, x-poll).
  SQL hardening file extended (NOT applied live): §4 revokes every
  service-only RPC by name/all signatures (credits, secrets, trials,
  card charges — schema-completeness only revoked on create) +
  payment_events unique index; §10 restrictive RLS `mfa_satisfied_gate`
  so direct PostgREST with an aal1 token on an MFA account cannot read
  gift codes, mint ceyo_live_ keys, or read user data. Verified
  locally: edgeMfaGate 2/2, operatorAuthorization 2/2, api mfaGate 6/6,
  kashierWebhook 38/38, giftCode 45/45, bun parse of every touched Edge
  Function. NOT verified live: SQL application (incl. §10 aal1/aal2/
  no-MFA PostgREST checks), Edge Function deployment, real payments.
  Verdict stays NO-GO until live proof.

- Backend hardening pass (Dec 22, local only, NOT published, no UI/prices
  touched): structured provider refusals (`delta.refusal`/
  `content_filter`) fail over to a different provider (bounded, only when
  nothing was shown); the final loop step executes only pure handoff
  tools (ask_user/connect_app/request_secure_login, browser
  login/show_user); legacy background runs refuse effectful tools (no
  effect ledger) and `effects.done` throws on DB error/zero rows;
  Developer gateway records usage fail-closed after provider success,
  validates/config-checks before charging, time-bounds every fetch,
  sends the Gemini key as `x-goog-api-key` header, caps JSON bodies at
  1MB while reading, and rate-limits durably via the new
  `check_api_rate_limit_for` RPC (in-memory fallback, warned, until the
  SQL is applied); Telegram Stars activation never downgrades a higher
  active plan. SQL in `docs/sql/20261222-review-loop-hardening.sql`
  (§5–§9, NOT applied live): profiles/subscriptions guards, gift +
  settle no-downgrade of plan/interval/provider, durable rate-limit RPC,
  onboarding atomicity/age gaps documented (complete_onboarding is
  live-only, not redefined; page now sends the entered age (fixed later Dec 22)). Verified locally: agentLoop 21/21, gateway 7/7,
  telegramStars 7/7, backgroundJobs+jobEffects+slice+telegram suites
  green, `tsc --noEmit` clean. NOT verified live: SQL application,
  gateway against real providers/keys, Stars payment end-to-end.

- Frontend/UX/pricing/marketing audit (Dec 22, local only, NOT published,
  no backend/billing logic touched): desktop/tablet OTP, 2FA, reset,
  set-password and forgot-password now render the desktop auth card
  (labelled digits, paste/arrow/backspace handling, live resend state)
  instead of the phone layout; tablet hub widths (861-1023px) no longer
  show a blank right panel; the right inspector no longer promises a
  live computer screen there (steps appear as chat cards); paywall and
  upgrade copy drop unproven "1000+ apps"/phone-and-video-call claims,
  state per-tier browser minutes and that only Ultra raises the daily
  allowance, and upgrade continues to /settings/plans with Escape/focus
  handling; cookie choice can be reopened from Settings and rejecting
  after accepting reloads so loaded optional scripts stop; landing,
  legal, company, compare, guides and country pages gain skip links,
  legal/refund/cookie/contact footer links, honest download labels
  (Windows EXE, Android APK not on Google Play), table captions/scopes,
  HTML noindex 404s, og:locale/image size, and lose unverified
  "Listed on"/"Most popular"/daily-guide claims; country plan cards
  show real per-tier features instead of empty text and name the
  eligible 7-day free Plus trial (no card); prices stay $20/$60/$120,
  Egypt from EGP 350, no public token numbers. Verified locally:
  focused suites 450/452 then ErrorBoundary 5/5 after expectation
  update (19 files incl. new DesktopAuthExtras tests), countries/auth
  62/62, `tsc --noEmit --skipLibCheck` clean. NOT verified live:
  exe/apk download availability/signing, X handle ownership, trial
  start/cancel, consent flow in a real browser, visual phone/tablet/
  desktop pass, SEO indexing/OG rendering.

- Trust/legal pass (Dec 22, local only, NOT published): one public
  support email, hello@ceyo.si, across legal/company pages, footers,
  site footer and in-app feedback (CEO@megsyai.com/support@ceyo.si
  removed from public copy; internal SMTP config untouched); all seven
  legal documents dated December 22, 2026; privacy Android permissions
  rewritten to match the current Dec 22 manifest (mic/camera/
  notifications runtime, photo picker, no contacts/calendar/location/
  Bluetooth, screen-capture removed); subscription terms now explain
  cancelling and refunds in plain words per channel (Play/receipt link/
  manual-crypto, deleting the app does not cancel); cookie consent
  banner added (accept/reject, EN/AR, hidden in Android WebView) and
  optional tracking is opt-in only — GTM/Meta/Clarity/AdRoll, TikTok,
  Mixpanel and first-party page views load only after accept, never on
  reject/no-choice/Do-Not-Track, noscript trackers removed; landing FAQ
  (EN/AR + 8 locales) and Terms state Android is a direct APK, not on
  Google Play yet, and there is no iOS app today. No company address or
  registration invented. Pricing/llms/sitemap/robots untouched.
  Verified locally: consent/banner/tiktok/legal/company/landing suites
  253 tests passed across 9 files (3 files rerun singly after worker
  timeouts under parallel load). NOT verified: live publish, real
  browser consent flow on ceyo.si, banner rendering on the landing
  iframe surface.

- Sequential review rounds (Dec 22 late evening, local only, NOT published;
  supersedes the keyless/outage notes below): hosted Telegram bots no
  longer load owner memories or expose `list_memories`, and are capped at
  30 AI replies/chat/hour; anonymous keyless model lanes (kilo/llm7/
  pollinations, incl. the developer gateway and Pollinations images) are
  opt-in only via `CEYO_ENABLE_KEYLESS=1` — a configured key replaces the
  synthetic bearer; provider attempt timeouts keep a 75% budget floor and
  local timeouts cool down as 408, not 503; routines retry transient
  failures (5m/15m) and pause after 3 consecutive failures, run 3-wide,
  cap 20 active/user with exact-duplicate refusal; background/morning
  ticks no longer starve behind the first page; tool args/results are
  deep-redacted before transcript/checkpoint persistence and completion
  push/email are generic (call only on explicit opt-in); cancel is
  conversation-scoped with clarification, waiting tasks ignore unrelated
  questions; account deletion removes every object under the user prefix
  in agent-artifacts/agent-workspace/agent-files; auto-fact extraction
  rejects health/finance/protected categories. Round 2: developer `/v1`
  gateway now charges the daily allowance, rate-limits per user, caps
  messages/tools/max_tokens/body/file, and video returns honest 501 (no
  processor exists); `/api/chat`, deep-research, transcribe and costly
  agent handlers charge usage; Egypt pricing trusts `cf-ipcountry` only
  on the ceyo.si zone and never the client timezone; pairing approvals
  are rate-limited per account/globally with trusted client IPs; the
  Supabase relay checks Origin and streams; observability paths are
  route templates (invite/username ids stripped), trackOnce no longer
  consumes its guard while opted out/unconfigured, sign-out clears
  analytics ids, TikTok/Sentry respect opt-out and Sentry scrubs
  user/breadcrumbs/extra; robots repeats private disallows for AI
  crawlers; llms/docs/cookies claims corrected; Play renewal orders key
  on the billing period; checkout has an in-flight guard and a 15-minute
  confirmation cap. Prepared SQL (not applied):
  `docs/sql/20261222-review-loop-hardening.sql` — API-key plan/cap guard,
  gift anti-hoarding + no-downgrade redemption, durable rate-limit RPC
  if missing. Verified locally this pass: targeted suites incl.
  telegramHosting/tg-bot/routines/account/observability 38/38,
  cerebrasKey tables 46/46, secrets/factExtract/billing/observability
  56/56, speedProviders/backgroundJobs/phase2 54/54, chat/handlers/
  billing/observability batch 161/166 before the 5 test-expectation
  fixes above; `tsc --noEmit` exit 0 on the earlier snapshot (rerun
  before packaging). NOT verified: live publish, SQL application, real
  chat/OTP/redemption/payment/device, consent flow, Plus-vs-Free limits,
  trial RPC definitions (absent from repo), profiles/subscriptions RLS
  column grants. Free-subscription distribution remains NO-GO until
  publish + SQL + live checks close.

- Continuation fix + unified package (Dec 22 evening, local only, not
  published): tracked/background task registration now assigns the job
  id explicitly (deterministic for a triggering message/idempotency key,
  random otherwise) instead of depending on a database default through
  an ignore-duplicates upsert. The three pre-existing phase2 failures
  are fixed: registry and legacy registration persist real rows, and the
  queue test now matches the shipped three-running-slots-per-user limit
  (the fourth task queues and starts after a slot frees). Verified
  locally in this pass: phase2 28/28, backgroundJobs/taskOutcome 44/44,
  agent/provider 87/87, desktop/computer/domains/icon 134/134,
  observability/email/providerKey 23/23, countries/docs/pricing 65/65,
  plus the developer-billing and non-Egypt checkout suites below.
  `ceyo-unified-dec22.zip` carries the current worktree version of every
  file in the Dec 22 packages plus this pass, so one last extraction
  closes package-order regressions. NOT verified: live publish, real
  chat/OTP/code redemption/payment/device, or free-subscription
  distribution readiness.

- Non-Egypt checkout honesty (Dec 22 evening, local only, not published):
  Dodo is paused (`DODO_ENABLED=false`), so there is no international/USD web
  checkout in the code today — non-Egypt buyers were silently routed to
  Kashier in converted EGP and even offered Vodafone Cash (an Egyptian
  01xxxxxxxxx wallet). Now `methodsFor` and gift quotes return card only
  outside Egypt, CheckoutBox shows Vodafone Cash only on Egypt quotes (and
  no Google Pay promise while the quote loads), and plans/checkout/gift UI
  disclose "charged in Egyptian pounds (EGP) through Kashier" before card
  entry. Egypt unchanged: fixed EGP 350/1,050/2,100, card + Vodafone Cash.
  Dodo was NOT re-enabled: it lacks pro_yearly/ultra_yearly products and a
  gift path, and no live Dodo/Kashier/Play payment is verified. Verified
  locally: focused suites 166/166 (regions, regionsPrices, billing route,
  CheckoutBox, useLocalPlanPrices); `tsc --noEmit` exit 0. NOT verified:
  live publish or any real payment. Still needs Hamza's decision: re-enable
  a verified international provider, accept Kashier-card-in-EGP for
  non-Egypt, or block non-Egypt web checkout until one exists.

- Developer billing real checkout (Dec 22, local only, not published):
  the `/developers` Billing tab's Choose button no longer fakes a
  selection ("selected… we will confirm activation") — it opens the
  real `CheckoutSheet` (lazy, same as Settings/GiftCards) for the
  monthly Plus $20 / Pro $60 / Ultra $120 plan on the signed-in
  account, so Egypt sees the EGP price (from EGP 350/month) in
  checkout and the plan activates only after the payment provider
  confirms (server-verified settlement, unchanged). Copy now says
  exactly that; the account's real current plan
  (`getActiveSubscriptionPlan`) is shown and its button is disabled
  as "Current plan"; onPaid reports the confirmed activation and
  refreshes the plan. Signed-out visitors still get sign-in, no dead
  button. No prices/limits changed; no general payment files touched.
  Verified locally: new `src/routes/developers.test.tsx` 3/3 +
  apiSite catalog 5/5 + domains 27/27. NOT verified: live publish,
  real payment from api.ceyo.si, or API-tier
  differentiation — the gateway still does not enforce per-plan API
  limits (`ceyo_api_keys.plan` is display-only today), so a paid plan
  is the account subscription, not a separate API entitlement yet.

- Review-and-fix loop (Dec 22 evening, local only, not published):
  agent audit fixes — internal English nudges (server search notes,
  not-finished/claim/file/report nudges) no longer flip an Arabic
  user's reply language; tools not offered in a step (verification,
  degraded, plain-conversation) are refused instead of executed, while
  last-step browser login/show_user handoffs still pause; request-shape
  provider rejections rotate only to a different provider group, capped
  at 3, so tool degradation is reached instead of re-sending an invalid
  schema to every lane; the file/report gate only runs when a save tool
  exists and no longer un-verifies a checked draft; background
  providers-down now tells the user it is a temporary outage (not the
  daily quota) and ends explicitly past the job deadline instead of
  requeueing forever; completed-partial no longer promises automatic
  resume. User-journey fixes — all nine user docs rewritten truthfully
  (web/Android APK/Windows/Telegram only; no iOS/macOS/Linux/Teams/
  Enterprise claims) with a guard test; Android FAQ in every landing
  language and llms.txt/llms-full.txt say direct APK download, not
  Google Play/closed testing; settings paywall usage multipliers derive
  from effective daily limits (Pro x1, Ultra x2 vs Plus today).
  Verified locally: tsc clean; agent/provider/docs suites 202/202;
  VERCEL=1 build succeeds. NOT verified: live publish, real chat,
  code redemption, payment. Still open at that point: non-Egypt checkout
  routing/disclosure, contest page cannot link accounts, phase2 registry
  tests, Plus-vs-Free limits decision. (The checkout disclosure and
  phase2 failures were fixed later the same evening; see above.)

- Stale-copy cleanup (Dec 22, local only, not published): the country-page
  sanitizer now catches the cancelled 3-day trial and token wording in
  every shipped language (dies/ditë/jours/Tage/дней/ημέρες/päivää/天/일/…),
  not only English — a completeness test proves all 195 cleaned pages carry
  none of it, while legitimate "3 steps"/Web3 copy stays. Settings usage
  no longer shows token numbers or "Up to 20x" (percentage only, paid is
  not labelled Unlimited). Docs mobile page no longer promises the
  cancelled 3-day Play trial, Ceyo.com, or Teams/Enterprise; it states
  Plus $20 / Pro $60 / Ultra $120, Egypt from EGP 350, free to start no
  card. UpgradeMomentHost now reads the real catalogue
  (`src/lib/payments/plans.ts`, Plus $20) instead of the dead $7
  `pricingData` model (that file is now imported only by its own test).
  ChangeEmailPage tests updated for the intentional `emailRedirectTo`.
  Verified locally: tsc clean; countries shared+completeness and
  ChangeEmailPage suites pass. NOT verified: live publish or visual check.
  Still open before any wide free-code distribution: live deployment,
  computer.ceyo.si, Supabase/OTP, real chat after the outage fix, real
  code redemption, real Kashier/Play payment, device test after ANR fix,
  bridge EXE, and a decision on Plus-vs-Free daily limits (currently
  equal at 500k/day, so a free Plus code raises no token limit).

- Observability audit (Dec 22, later pass): funnel dedupe ids shared client/server (`payment:<orderId>`, `<event>:<userId>`), server checkout step renamed `checkout_order_created`, `identify()` merges anon->user once (rotates on account switch), consent withdrawal drops queue/identifiers, Sentry + web-vitals now opt-in (were running with no choice stored; web-vitals path normalized), Langfuse trace per turn, props cannot override identity/dedupe fields. `scripts/observability-verify.mjs` = name-only activation report + synthetic probes; per-system arrival proof and the one-payment Kashier proof protocol are in `docs/observability.md`. Focused tests: observability/analytics/consent/attribution/landing 65/65. Still no sink live-verified (no keys set), Kashier still has no successful payment on record.
- Observability (Dec 22): unified layer in `src/lib/observability/` — Mixpanel site/click/rage/dead-click (browser, no SDK), Langfuse model/agent step metadata from agentLoop, Sentry browser/server errors, providers-down fan-out, `scripts/observability-digest.mjs` issue extraction. Metadata-only privacy boundary; initial page views de-duplicated and click labels never use visible row text. Funnel emitters and auth identify were wired later Dec 22; Future AGI stays off until card approval. The extracted package initially broke the visible Vercel build by removing the legacy `providerKey` export; a compatibility alias is included in the Dec 22 fix package. No Mixpanel/Langfuse/Sentry/Future AGI sink is live-verified until its token/DSN/keys are set on the dedicated live project and a real event/trace/error/eval is seen. Activation steps and card gates are in `docs/observability.md`.

- Desktop reference design corrected after Hamza rejected the first
  implementation as ugly (Dec 22, 2026, local only, not published):
  precise review found the approved neutral reference had been washed
  orange/brown, the phone header overlaid desktop search, chat kept
  phone glass/double composer surfaces, the footer crowded out the
  profile, and sign-in became a split marketing hero. Now surfaces are
  neutral black/white/grey exactly like the reference (292px bot list /
  chat / 320px bot-screen + Routines inspector >=1180px), Ceyo
  red-orange (#ff3d2e -> #ff7a00 -> #ffb020) is accent only, search and
  create no longer collide, primary bot is a normal reference row with
  preview/time, footer is compact links + profile, chat header/composer
  are flat desktop surfaces, create-bot suggestions are two columns,
  and desktop sign-in is one centred neutral card with the official
  logo filling its tile. BrandLogo serves the exact official icon file
  (`src/assets/ceyo-icon-official.png`, byte-identical to
  `ceyo-launch/ceyo-icon-official.png`). All layout rules are scoped to
  the desktop frame >=1024px; phone layout untouched. Verified
  locally: tsc clean; DesktopAppShell + desktop settings + brand
  suites 22/22. NOT verified: live publish, signed-in desktop visual
  check, real desktop sign-in.

- Temporary-outage fix (Dec 22, 2026, local only, not published):
  plain chat no longer ends on "حصل عطل مؤقت" while fallbacks sit
  untried. Cerebras/compat request-shaped rejections (400/409/413/422…)
  rotate to every remaining candidate instead of returning mid-rotation;
  rate-limit jumps' skipped keys are probed before all-providers-down;
  attempt timeouts are budget-aware with wider first-byte budgets
  (Meta 25s) so healthy-but-queued lanes are not aborted and cooled;
  compat max_tokens capped 4096; cooling tail is provider-diverse (8);
  keyless lanes always remain candidates; proxyCore Cerebras 400
  rotates. If every provider still fails on the full agent request,
  plain chat makes ONE degraded retry (tool-free, hard-compacted,
  trimmed system, 2048 output) before the paused update.
  NOT verified: live publish, real chat on the domains, or which
  upstream status produced the Dec 22 outage message (needs Vercel
  logs: "[agentLoop] all providers down").

- Desktop design separated from phone, all app pages (Dec 22, 2026,
  local only, not published): the desktop frame now covers every
  signed-in app route (workspace, chat, library, settings, wallet,
  usage, profile, bots/people/groups) instead of only rail
  destinations, with Chat + Library added to the rail. New
  `src/styles/desktop-clean.css` is the desktop-only design layer —
  every rule scoped to `.ceyo-app-frame[data-desktop-enabled]` at
  >=1024px: flat surfaces, hairline borders, 8px radii, no phone
  glass/blur/shadows, measured 880/1120px columns for sub-pages
  (library etc.), centred dialog/sheet panels, one focus ring, thin
  scrollbars. Landing/marketing/legal/auth/onboarding keep their own
  pages; phone design untouched. Verified: DesktopAppShell +
  desktop settings tests 14/14 incl. route-separation and CSS-scope
  contracts. NOT verified: live publish or signed-in visual check.

- Desktop sidebar redesign (Dec 22, 2026, local only, not published):
  the >=1024px rail is now 240px (76px compact, persisted), official
  BrandLogo instead of a generic Bot icon, Menu section label, 46px
  items with icon tiles, red-orange gradient tile on the selected
  item, smooth width transition and reduced-motion support. Phone
  layout/chrome untouched (rail only renders >=1024px).
  Verified: DesktopAppShell tests 7/7, tsc clean.
  NOT verified: live publish or signed-in visual check on desktop.

- Desktop Settings design unification (Dec 22, 2026, local only, not
  published): Settings main/sub-pages, Connectors, security/account
  sub-pages and plans/gift cards now use the desktop workspace canvas,
  surfaces, 8px radii and 880px measure inside the signed-in desktop
  frame at >=1024px. Connectors no longer cover the desktop rail, and
  security pages no longer render a second sidebar inside it. The main
  Settings title is desktop-only; phone layout/chrome are untouched.
  Verified: desktop settings contract + DesktopAppShell + SubShell
  tests 17/17, tsc clean. NOT verified: live publish or signed-in
  visual check on desktop.

- Desktop auth hero (Dec 22, 2026, local only, not published): new
  `DesktopAuth` (golden-towers plate + looping clip, white card right,
  amber accents, 1672×941 `--u` scale) rendered by AuthPage only when
  `!isMobile`; phone flow (MobileAuthIntro/Extras) untouched. Same
  email-check → password/create flow, Google, forgot-password, inline
  errors. Verified: tsc clean. NOT verified: live publish, visual
  check at 1440×960, real sign-in on desktop.

- Windows/Android download buttons (Dec 22, 2026, local only, not
  published): hero + Settings Windows buttons pointed at
  `/downloads/Ceyo-Desktop-Windows.zip`, but `public/downloads/` is
  empty, so the download 404'd. Both now point at the public
  `elgiza2/ceyo-downloads` release v1.0.1 asset (verified release
  exists Dec 22, 2026), Settings label corrected 2.0.0 → 1.0.1.
  Added Android app button (hero + Settings) pointing at
  `ceyo-downloads` release tag `android-v1.7.11`, asset
  `Ceyo-1.7.11-55.apk` — that release still has to be created and
  the APK uploaded before the Android button works. English FAQ
  phone-app answer updated; translated FAQs still say closed
  testing. Verified: tsc clean, landing tests 126/126.

- First-launch ANR fix (Dec 22, 2026, local only, not published):
  Run Cloud test of 1.7.11 showed "Ceyo isn't responding" after Get
  Started. Root causes: HubChat statically imported into AgentHubPage
  (~2MB deps incl. markdown/KaTeX, AttachMenu, integrations catalogue)
  so bot-home first paint paid for the chat; `lazyWithRetry` 8s timeout
  was named ChunkLoadError, so slow-but-healthy loads triggered a full
  document reload restarting the cold boot; CallHost (~600KB) preloaded
  during initial mount; People section + realtime mounted during first
  paint; nextHop forced warm-up at 1.2s idle deadline. Fixes: HubChat
  lazy (AgentHubPage chunk 224KB → 52.5KB in local build, HubChat
  172KB separate), timeout 20s and no longer a chunk-load error (no
  reload on slowness), CallHost preload delayed 8s (voice fast path
  unchanged), People mounts after idle, nextHop warms AgentHub from
  /onboarding and waits for real idle. Verified: tsc clean, new
  lazyWithRetry tests 2/2, vite build succeeds. NOT verified: publish
  to app.ceyo.si, retest on Run Cloud/real phone, post-sign-in flow.

## Current work (Dec 21, 2026)

- Documents/reports/plan display (Dec 21, 2026, local only, not
  published): text/markdown reports in the file preview now render
  formatted (`DocumentText`: dir=auto per block, named link chips
  instead of raw percent-encoded URLs, headings/lists, normal font)
  instead of raw monospace that garbled Arabic and markdown brackets;
  source view toggle kept, code/data files stay raw LTR. Chat answers
  get dir=auto on paragraphs/items/headings. Preview bar filename is
  bidi-isolated and back is a clean labelled pill (رجوع/Back, RTL
  chevron) in both file preview and media lightbox. Plan card no
  longer renders in chat (internal update_plan tracking unchanged).
  Report completeness gate: short/unstructured/"no information"
  report drafts are sent back for real research and a full structured
  report (summary, sections, verified facts, conclusion, relevant
  sources) up to twice before saving. Tests: DocumentText +
  PreviewGlassBar + selfHealing + FormattedAnswer 44/44.

- Egypt EGP 350 / Ceyo by Megsy / Meta Ember audit (Dec 21, 2026, local
  only, not published): Egypt fixed prices (Plus 350 / Pro 1,050 /
  Ultra 2,100 EGP monthly, yearly x10) were already correct in
  `plans.ts`, billing quote, Kashier order/renewal, landing cards+note
  and Settings plans. Gaps fixed: `/countries/egypt` designs, offers
  JSON-LD, FAQ and pricing body now use EGP 350 via `plansFor("eg")`
  (other countries stay USD); Egypt landing intro/FAQ no longer state
  $20; `llms.txt`/`llms-full.txt` now state Egypt EGP prices and
  "Ceyo by Megsy"; Arabic trial-discount copy now says 175 EGP instead
  of 350 in Egypt; gift-card page shows the server EGP quote for
  Egyptian web buyers. "Ceyo by Megsy" verified in About/company
  pages, legal About source, Settings About row/footer and
  delete-account. Meta Ember verified first in `META_MODELS`
  (`muse-ember-1.1`, then `muse-spark-1.3`); live Ember call and
  publishing still pending.

- Bots not showing fix (Dec 21, 2026): workspace bootstrap in
  `src/lib/agentsky/store.ts` is now time-bounded (12s) and retried
  (3 attempts, growing delay); an empty roster result is retried
  (session/RLS race after sign-in) and never replaces a previously
  known/cached roster; a failed refresh with known bots clears the
  error instead of banner-ing over them; the fresh-window shortcut no
  longer reuses an empty roster. AgentHub home now shows an explicit
  "No bots found" state with Reload / Create instead of a silent blank
  list. Tests: `store.test.ts` + botLooks/HubParts 7/7, tsc clean.
  Publishing still pending (local worktree; live surfaces unchanged
  until deployed).

- Meta cheapest-first model chain (Dec 21, 2026, local only, not
  published): owner asked for the training-data (Contributor) model,
  cheapest and best; Meta removed `muse-spark-*-contributor` from
  Model API on Dec 16, 2026 (requests fail), so `META_MODELS` is now
  `["muse-ember-1.1", "muse-spark-1.3"]` — Ember 1.1 first
  ($0.07/$0.002 cached/$0.35 per 1M, 1M context, tool calling),
  Spark 1.3 same-key fallback. Key stays in the `provider_api_keys`
  pool / `META_API_KEY` env only, never in code. Live Ember call with
  the owner's key and publishing still pending.

- Email/Google sign-in ANR pass (Dec 21, 2026, local only, web not
  published; Android shell 1.7.10): removed the unused 4.5s auth-page
  interval that re-rendered the whole sign-in screen forever, email
  account-lookup chunk prefetches on idle at the email step instead of
  on the Continue tap, no framer step transition inside the Android
  shell, Google id-token exchange bounded at 30s, auth-orbit orb
  extras (halo/dots/wave/sleep) never paint. Native shell: keyboard
  visualViewport resizes coalesced to one --ceyo-vh write per frame,
  auth characters fully static (the generic orb-float cap had
  re-animated all 8), image MutationObserver skipped on auth screens,
  offscreen pre-raster off, INJECT once per load, Google sheet
  cancellation settles immediately (no stacked second sheet/Custom
  Tab after a cancel), fast Custom-Tab back-out settles cancelled,
  PKCE callback no longer loads "/" racing the exchange. Auth suites
  35/35 + tsc clean locally; phone/Run Cloud retest still pending.

- Chat lightness pass (Dec 21, 2026, local only, not published): transcript
  text materialises lazily instead of re-cleaning the whole reply per
  streamed chunk (cleanText/payload caches, choice-JSON fast path);
  HubChat composer/avatars/pinned bar are memoised with stable props so
  stream frames skip them, per-bubble O(n^2) lookups precomputed, window
  expansion locked to one step per restore, scroll-follow coalesced to
  one rAF, LatestButton observer no longer re-subscribes per render;
  phone blur cap leaks closed (composer 12px, legacy /chat composer 22px,
  toasts/hub bars 18px, orb state morph) at the existing 8px budget.
  Relevant suites pass locally (timing assertion flakes only under
  parallel sibling load); real-phone verification still pending.

- Long-task reliability pass (Dec 21, 2026, local only, not published):
  final-result delivery hardened end to end — background `deliverFinal`
  overwrites empty placeholder rows instead of being swallowed, a saved
  chat final can no longer be replaced/hung by post-save steps
  (conversation touch, tracked-task close, push all bounded/fail-soft),
  progress saves are serialized+bounded, reply reclaim and stale-chat
  recovery claim only the exact heartbeat they saw (no duplicate runs),
  stale plain-chat replies get a visible interrupted note instead of an
  empty row, background retry attempts reset after real progress
  (per-incident), loop poll/cancel/checkpoint/effect-ledger hooks are
  time-bounded and effectful tools never run unledgered, duplicated
  O(n^2) block removed from context compaction, team-tick preserves
  progress across retries with a 96-cycle ceiling, agent-scheduler
  claims atomically honouring each row's cron and never marks a failed
  session-create "done", team-orchestrate surfaces save failures.

- Web auth/onboarding silent-failure pass (Dec 21, 2026, local only, not
  published): Google/provider sign-in has its own submitting state (spinner
  on the Google button only, email form only disabled) with a 120s ceiling
  covering the native external-browser return, inline localized
  timeout/cancel feedback, and bfcache recovery; email/password/OTP and
  onboarding setup requests are bounded (30s) with inline role=alert
  errors on every auth surface (intro, OTP/reset extras, desktop, MFA
  with Retry); unhandled errors/rejections from any page/button now show
  a throttled toast instead of failing silently (aborts/chunk reloads
  stay quiet); `agentsky/store.ts` TypeScript errors fixed at the source
  (`agentApi.sessions()` typed `SessionInfo[]`, cached sessions sanitized).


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

- Dec 22, 2026 developer billing: `src/routes/developers.test.tsx`
  3/3 (Choose opens CheckoutSheet for the picked monthly tier, no
  fake-selection copy, confirmed-payment message + plan invalidation,
  current-plan display/disabled button, signed-out sign-in instead of
  Choose), apiSite catalog 5/5, domains 27/27. CheckoutSheet itself
  is mocked in the page test — its checkout flow and server
  settlement are covered by the existing billing suites, and a real
  payment from api.ceyo.si is NOT verified until published and paid
  for real.

- Dec 21, 2026 Meta model chain: `cerebrasKey.tables.test.ts` 45/45
  passed (Ember-first chain asserted); `freeProviders.test.ts` 9/10,
  the 1 failure pre-existing Arabic all-providers-down wording,
  unrelated. Contributor removal + Ember pricing from Meta's official
  pricing page (dev.meta.ai, checked Dec 21, 2026). Not published;
  no live Ember request sent yet.

- Dec 21, 2026 long-task pass: relevant vitest suites 419/420 passed
  (agentLoop x5, chatTurnClaim, backgroundJobs incl. 3 new delivery
  tests, backgroundChatRecovery, selfHealing x2, agentPlans, new
  longTaskDelivery, teamWork, schedulerRunner x2); the 1 failure is
  pre-existing (agentLoop.test step-exhaustion expects the retired
  'say "continue"' wording). `npx tsc --noEmit` exit 0. Edge functions
  syntax-checked only (no Deno locally). Not published; live long task
  + stream-drop delivery still needs a real-device/live check.

- Dec 21, 2026 auth/onboarding pass: `npx tsc --noEmit` clean (was 2
  errors in `src/lib/agentsky/store.ts`); targeted vitest suites passed
  (Google button, MobileAuthIntro, global error feedback, onboarding +
  gate, MFA, OAuth callback/authorize, invite, reset/change/delete,
  TwoFactor, authI18n, native googleAuth, chatOrder); `npm run build`
  succeeded. Not published; live Google sign-in not retested.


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
- Dec 21, 2026 login freeze / missing email button (Android 1.7.5):
  auth entry no longer clips actions (100dvh+min-height:690+hidden
  removed), entrance keyframes no longer start at opacity:0, orbit
  @property travel animation removed (main-thread repaint), /chat+
  /library prefetch skipped in the native shell. Native shell INJECT
  carries the same guards so the fix works against the live site.
  Verified locally only: vitest MobileAuthIntro+GoogleSignInButton
  9/9, CSS/TSX syntax checks, APK 1.7.6 (50) built+signed. Web side
  NOT published; device confirmation pending.
- Dec 22, 2026 computer.ceyo.si: dedicated Agent Computer pairing surface
  (domains.ts "computer" surface; ComputerPage with real pairing-code
  input wired to the desktop bridge, code creation, download, connected
  devices; /computer on every host, / on the computer host; Settings
  links to it). desktop.server builds its admin client from
  supabaseServerConfig (public URL fallback) and reports a plain
  "not set up" error instead of raw Supabase env names. Verified locally:
  tsc clean, domains/settings/desktop/routes suites 161/161. NOT live
  until: package published, computer.ceyo.si DNS + Worker route added,
  SUPABASE_SERVICE_ROLE_KEY (or CEYO_SERVICE_ROLE_KEY) set in the live
  Vercel project, desktop_* tables confirmed in Supabase, and the
  Windows exe rebuilt from ceyo-desktop-agent/electron (bridge app,
  opens computer.ceyo.si) replacing the wrapper-only 1.0.1.
- Dec 22, 2026 fix-review-fix loop: Hostinger SMTP moved off worker-mailer
  (its `cloudflare:sockets` import broke the Vercel build) to a Node
  net/tls sender (`src/lib/email-templates/smtp.server.ts`); both
  `VERCEL=1 vite build` and the default Lovable/Cloudflare build now pass
  locally. Public copy no longer claims paid plans raise the daily limit
  (Free=Plus=Pro cap today; only Ultra raises it — paid plans unlock more
  bots), token numbers were removed from the subscribe-gate prompt, the
  dead $7/$15 pricingData catalogue became a shim over plans.ts, and
  siteKnowledge.md was rewritten to current facts. Observability funnel
  events are wired (signup_completed, first_task, bot_created,
  checkout_started, payment_completed), identify() runs on auth changes,
  Langfuse traces carry step latency, and CSP allows api.mixpanel.com.
  Android deep links dropped the lovable.app host (web.ceyo.si instead;
  autoVerify stays off until assetlinks.json is published). Verified
  locally: tsc clean; payments/landing/countries/observability/billing
  suites 864/864. NOT live until published and re-verified on the domains;
  Mixpanel/Langfuse keys, Supabase email config, computer.ceyo.si DNS and
  real payment/device proofs remain open.
- Dec 22, 2026 conversion/attribution/pricing audit fixes (local only, not
  published): consent+DNT-gated UTM/gclid/fbclid/ttclid capture with
  first/last touch (`src/lib/analytics/attribution.ts`), echoed through
  landing app links and shared across ceyo.si subdomains by cookie;
  funnel events (signup_completed/first_task/checkout_started/
  payment_completed) carry ft_*/lt_* dimensions; Meta InitiateCheckout +
  Purchase and TikTok InitiateCheckout + CompletePayment wired to the
  server-verified checkout points with order-id event ids; /pricing and
  landing gained a Free/Plus/Pro/Ultra difference table (bots, browser
  minutes 30/120/300/600, only Ultra raises the daily allowance, 7-day
  Plus trial no card) in all 10 page languages; "own/separate computer
  per bot" copy softened to cloud workspace across landing/pricing
  languages; self-serve subscription cancellation in Settings via
  /api/billing `cancel_subscription` (Play stays Play-managed, paid
  period runs to its end). Order attribution + cancel-at-period-end
  persistence need `docs/sql/20261222-attribution-and-cancel.sql` applied
  by the operator (not applied live); until then both degrade honestly.
- Dec 22, 2026 SEO/perf/UX audit fixes (local only, not published): guide
  generation frozen (seo-daily cron removed, script opt-in via
  SEO_GUIDES_GENERATE=1) with a sitemap drop guard
  (`scripts/seo-sitemap-guard.mjs` + allowlist) so a local publish cannot
  silently delete the 300+ live guides this repo (100) does not have yet —
  sync procedure + Search Console steps in
  `docs/seo/guides-sync-and-search-console.md`; raw country data scrubbed
  of cancelled 3-day-trial/token copy in all languages
  (`scripts/clean-country-copy.py`, guarded by `rawCopy.test.ts`), llms
  country count corrected 195→22 markets; app-only CSS moved out of the
  render-critical bundle into `app-lazy.css` (spaBoot chunk): critical CSS
  597,028→356,532 B raw / 104,104→62,339 B gzip; landing footer video
  preload auto→metadata, BrandGhost srcSet, LiveKit warms on call-button
  intent only (not chat open); desktop inspector floor 1180→1440px so chat
  is never squeezed to ~304px, touch targets ≥44px, visible focus incl.
  call button, light-mode muted/orange contrast to WCAG AA, tablet
  768–1023 auth canvas + desktop-size OTP; Playwright regression suite in
  `e2e/` + `.github/workflows/e2e.yml` (local/preview only, production
  refused by config, checkout intercepted). Verified locally: production
  build succeeds; sitemap/countries/domains/brand/desktop-shell suites
  pass. NOT live: guide sync, Search Console resubmission, visual/device
  checks and the e2e CI gate still need a browser/dashboard pass.
- Dec 22, 2026 100% push (local only, not published): raw country data
  scrubbed of unproven claims in 57 languages (195 files, 2,121 fields;
  `scripts/clean-country-copy.py` idempotent + `rawCopy.test.ts` guard);
  guides/sitemap synced to live (600 guides, 696 URLs, drop guard passes
  with empty allowlist; `scripts/seo-sync-live-guides.py`); observability
  funnel de-duplicated (shared insert ids, anon→user identify merge,
  opt-in Sentry/web-vitals, consent-withdrawal purge) with
  `scripts/observability-verify.mjs` arrival-proof probes; schema
  completeness SQL in `docs/sql/20261222-schema-completeness*.sql`
  (create-if-absent, apply via Lovable/operator only, never edit
  `supabase/migrations/` by hand); Android 1.7.12 (56) APK and Electron
  bridge 2.0.2 rebuilt locally (debug-signed/unsigned — device, Play
  upload key, NSIS installer and code signing still open). Verified:
  `tsc --noEmit` clean, `VERCEL=1 vite build` succeeds, countries
  722/722, observability 65/65, sitemap/guides 56/56. NOT live: publish,
  SQL application, OTP/chat/payment/device proof, analytics arrival.
- Dec 22, 2026 continuation claims sweep (local only, not published):
  last public "own/separate computer per bot" remnants removed from the
  upgrade dialog (`UpgradeMomentHost`) and the SEO guide generator
  (`buildGuide.ts` FAQ/cards/workflow/scorecard), now "cloud workspace
  for the task"; guide tests guard against the claim returning. Live
  ceyo.si/pricing checked Dec 22 21:02 Cairo still serves the older
  separate-computer copy, so extraction/deployment of the 100% package
  was not yet live. Verified: guides/landing/compare suites 112/112.

## Round Dec 22 late night (templates/contest/landing/quality gates)
- Welcome email: removed separate-computer claim, guard test bans 1,000+ apps/wallet/3-day/token claims; llms states 195 country pages, 22 indexable markets, rest noindex.
- Contest closed honestly (410 API, noindex page, robots disallow); tiktok-purchase Edge Function now requires authenticated user + MFA gate, identity from verified record only; refund terms state manual review via hello@ceyo.si, no automatic refund.
- Landing footer dead video/poster and missing character assets replaced with existing assets; computer.ceyo.si settings row disabled "coming soon" until DNS; download buttons aria-label mismatch fixed (axe).
- Quality gates activated: Playwright+axe e2e (25/26 before aria fix), lint:e2e green, full lint completes with pre-existing prettier/any debt; Android version unified 1.7.13/57.
