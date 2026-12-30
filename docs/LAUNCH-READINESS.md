# Ceyo launch readiness — full cleanup pass (29 Dec 2026)

Internal certification. Verdict: **NO-GO for global launch / heavy marketing**
until the BLOCKED and FAIL items below are proven live. Nothing here is
claimed from code alone; unverified stays unverified.

## Inventory (measured on main @ PR #122)

- 2,964 tracked files; 2,211 under `src/` (~38 MB), `public/` ~30 MB.
- 111 API route files, 495 test files, 11 Supabase migrations in
  `supabase/migrations` + 52 operator SQL files in `docs/sql` (several
  guardian/referral migrations written but **not applied** to production).
- 97 runtime + 26 dev dependencies. ~902 `: any`/`as any` occurrences.
- Largest hand-written files: `src/index.css` 3,999 lines,
  `src/styles/deferred.css` 3,617, `src/lib/ceyo/agentLoop.server.ts` 2,742.
  Generated (do not hand-edit): integrations catalog, guides pages.json,
  ai-gateway models, routeTree, supabase types.

## Cleanup done in this pass

1. **TypeScript errors 11 → 0** (`npm run typecheck` added; there was no
   typecheck script or CI gate, which is how these accumulated):
   - `reducto` and `tavily` were missing from the `KeyProvider` union and
     env map, so their env-key fallback could never work. Added
     (`REDUCTO_API_KEY`, `TAVILY_API_KEY`); pool behaviour unchanged.
   - Pending-checkout storage type now declares `orderId`/`check` instead
     of leaking `unknown` into checkout state.
   - Play purchase recovery now filters by product: checkout previously
     passed a productId the function ignored, so recovering *any* earlier
     Play purchase counted as success for the plan being bought. Covered
     by new `playRestore.test.ts` (2 tests).
   - Scheduler OIDC signature bytes typed `Uint8Array<ArrayBuffer>`.
2. **Dead files removed** (zero references anywhere in the repo):
   `InternalBrowserCard.tsx`, `CardPreview.tsx`, `GiftCardArt.tsx`,
   `verify-vault-glass.tsx` (189 lines).
3. **SSRF fallback hole closed**: `serverWebFetch` handed private/blocked
   URLs to the Nimble extractor fallback after the SSRF guard rejected them,
   and its `isBlockedHost` helper was dead code. Blocked URLs now return
   "Private network addresses are blocked" terminally (18 reject/block
   tests pass; the "allows public host" tests fail only in this sandbox,
   whose DNS returns 198.18 benchmarking addresses the guard rightly
   rejects).
4. **Owner-named fixes**: Earn pill gift icon was white-on-white (invisible)
   in the drawer — now pink on the white tile. Referral copy no longer says
   friends "pay $1"; it says they "take the offer" (ياخدوا العرض), matching
   the owner's wording. Counting rule unchanged (paid $1 intro only).

## Verified in this pass

- `tsc --noEmit`: clean (was 11 errors in 4 files).
- Targeted vitest: playRestore + providerKey + reductoParse +
  CheckoutSheet = 14/14 pass.
- Full vitest suite: did not finish within 270 s in this environment;
  partial run showed 62 failing tests before timeout (stale expectations,
  environment DNS, media-card copy) — a full green run is still owed and
  is a launch blocker for the Quality category.
- Publish guard: OK (298 public-copy files, no token numbers, no Egypt FX
  amounts, /refund present, real 404) + guard tests 39/39.

## Certification by category

| Category | Status | Evidence / blocker |
| --- | --- | --- |
| Code quality | PASS WITH WARNINGS | tsc clean now; ~902 `any`, prettier/eslint debt is large (919 problems in 7 sampled files, almost all formatting) — do not mass-format in one diff. |
| Frontend stability | FAIL | Production surface still flips between versions between checks (headline, CTA hosts, refund contact/14-day wording); black FOUC on first paint; app/web session split. Review build is ahead of production. |
| Backend / API | PASS WITH WARNINGS | 111 routes; known open bugs from earlier audits (`/api/wallet-action` missing, sandbox fetch/SSRF review, voice transcription 502, Telegram fallback) not re-proven fixed here. |
| Database integrity | BLOCKED | Guardian/referral history migrations not applied (owner approval); Dec 27 review found security settings partly reverted (38 SECURITY DEFINER, 10 anon-executable) — re-verify before launch. No destructive change made. |
| Storage | NOT VERIFIED | Buckets were 0 in Dec 27 review; orphan/duplicate file audit needs production storage access. Nothing deleted. |
| Security | PASS WITH WARNINGS | Security Guardian daily 04:00 Cairo in code; first scheduled production cycle not yet run; `npm audit` could not run in this environment (registry policy 403) — the guardian workflow runs it + gitleaks. |
| Performance | PASS WITH WARNINGS | HubChat 460→155 KB, lazy pages, fra1 region, SW + speculation rules (PR #113/#120). Remaining: core CSS ~327 KB, entry ~365 KB, TTFB measured 1.0–1.7 s on live surfaces. |
| Agent reliability | NOT VERIFIED | Ecosystem guardian checks stuck/failed jobs daily in code; no production cycle evidence yet. |
| Cloud computer | NOT VERIFIED | Live desktop mouse/keyboard end-to-end not proven in this pass. |
| AI providers | PASS WITH WARNINGS | Sarvam-first routing in code; live model-label/log proof of Arabic replies still inconclusive; AI did not reply on review (no server keys there). |
| SEO | PASS WITH WARNINGS | robots/sitemap/canonical/JSON-LD/hreflang checked by ecosystem guardian; Search Console/backlinks/rankings not integrated. |
| Backup / DR | NOT VERIFIED | Backup freshness/restore test cannot be verified from inside the app; needs operator access. Never shown as healthy. |
| Deployment | FAIL | Production publishing blocked by Vercel daily limits on known accounts; review account also rate-limited Dec 29 evening, so even the review link lags main. Duplicate publisher paused earlier, but flipping persists — one-origin proof still missing. |
| Scalability | NOT VERIFIED | No load test run (production stress is forbidden; staging load test still owed). Million-user readiness is **not** claimed. |
| UX / product | PASS WITH WARNINGS | Owner reviewing on phone; drawer/menu/message-menu fixes awaiting his confirmation on the exact build. |
| Payments | BLOCKED | No real Kashier payment/webhook/activation/renewal/refund proof; owner said he will run fresh OTP + real payment himself after root fixes. Exact approval required per payment. |
| Monitoring | PASS WITH WARNINGS | Performance/Security/Reliability/Control Center/Ecosystem guardians merged with Cairo schedules; daily runs start only when this code reaches the production deployment they target, and history needs the migrations applied. |

## Known waste not removed (needs owner/operator decision)

- ~32 runtime dependencies with zero references in the repo (most unused
  Radix primitives, recharts, cmdk, embla-carousel-react, react-day-picker,
  @ston-fi/sdk, @ton/crypto, vite-tsconfig-paths, …). Removing them needs a
  lockfile regeneration (`package-lock.json` + `bun.lock`) and a full build
  verification; do it as its own change, not bundled with behaviour fixes.
  `@capacitor/android`, `@tailwindcss/vite`, `@tanstack/router-plugin` are
  build/native tooling — verify before touching.
- Orphan-but-parked features kept deliberately: `people/People.tsx`
  (user-to-user hidden for now), wallet `MarketsView`/`SendForm` (wallet
  code frozen by owner), `MorningRecordCard.tsx` (built, not wired into the
  bot profile Scheduled tab — wire it or delete it, owner's call).
- TODO/FIXME: only 5 in `src`. `console.log`: only voice worker + video
  script + skill docs — acceptable.

## Required approvals / next steps (in order)

1. Owner: apply guardian + referral migrations to production Supabase
   (history persistence + referral claiming).
2. Production publish route once Vercel daily limits reset; then repeated
   live checks proving no version flipping (save wrong-response evidence
   from the same response if it recurs).
3. Owner: fresh-signup OTP and one real Kashier payment (he said he will).
4. Staging load test + backup restore test in isolation.
5. Dependency-prune change with lockfile regen + full build/test.
6. Only then: marketing GO decision.


## Canonical publisher (owner decision, 2026-12-30)

- Canonical production publisher: Vercel project `hello-95395439/ceyo` (Git-connected to this repo, `main`) behind the Cloudflare Worker `ceyo-proxy` (routes: `ceyo.si`, `www.ceyo.si`, `web.ceyo.si`, `app.ceyo.si`, `telegram.ceyo.si`).
- `mrelgizas-5673/ceyo` is NOT a publisher: no production deployment, no Git connection. Do not publish there and do not stop `hello-95395439/ceyo`.
- Egypt Plus month-1 price EGP 54 is intended (Plans and checkout agree); public intro ladder $1/$2/$6, Egypt regular EGP 350 from month 4.
- Nine approved bot looks: Ceyo, Anchor, Challenger, Quietflame, Stargazer, Storyweaver, Sunbeam, Wanderer, Wildcard. Owner bots `My friend` and `سيو` stay visible; QA/Verify/Test chats are hidden, never deleted.
- Cloudflare Workers Observability logs for `ceyo-proxy` enabled 2026-12-30 (invocation logs persisted, 100% head sampling).
- In-app health alerting (`alerting` in `/api/public/health`) still needs `ALERT_TELEGRAM_BOT_TOKEN` + `ALERT_TELEGRAM_CHAT_ID`/`TELEGRAM_ADMIN_IDS`, or `ALERT_WEBHOOK_URL`, in Vercel env — none set as of 2026-12-30.
