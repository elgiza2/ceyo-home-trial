# E2E regression suite (Playwright)

From the 22 Dec 2026 red-team audit §15. Before this, there was no e2e gate
at all — CI had routine/SEO workflows only.

## Run locally (activated 22 Dec 2026)

```bash
npm ci                            # @playwright/test + @axe-core/playwright are devDependencies
npm run test:e2e:install          # one-time: playwright install chromium
npm run test:e2e                  # chromium project; dev server auto-starts
npm run test:e2e:all              # + webkit-phone project (needs: npx playwright install webkit)
npm run lint                      # full eslint (currently red — see below)
npm run lint:e2e                  # scoped eslint for test/config files (green)
```

No second terminal and no `.env` needed: `playwright.config.ts` starts the
Vite dev server itself (`webServer`, local targets only) and, when no `.env`
/ real Supabase vars exist, passes inert placeholder Supabase vars — without
them the SSR entry throws at import and every route 500s (verified
22 Dec 2026). A real `.env` or CI secrets always win; placeholders never
override. `@playwright/test` is exact-pinned (1.65.1) because the browser
revision moves in lockstep with the package — bump both together
(`npm run test:e2e:install` after any bump).

`E2E_BASE_URL` defaults to `http://127.0.0.1:5173`. Production hosts are
refused by `playwright.config.ts` unless `E2E_ALLOW_PROD_READONLY=1` is set
for a deliberate read-only smoke. Suites never create accounts, never use a
real OTP, and intercept checkout traffic — no real charge is possible.

## Suites

| File | Covers |
|---|---|
| `smoke.spec.ts` | `/`, `/pricing`, `/auth`, `/guides`, `/compare`, `/countries` load, no console errors / failed same-origin critical requests; navigation + deep links from the sitemap |
| `responsive.spec.ts` | No horizontal overflow at 320/360/390/720/768/1024/1180/1440/1920; inspector never squeezes chat ≤360px (floor raised to 1440px); primary touch targets ≥44px |
| `pricing-seo.spec.ts` | $20/$60/$120 + "Free to start, no card", no 3-day-trial/token/lovable.app copy; canonical host, JSON-LD parses; robots/sitemap (22 countries, no .svg, no dupes); bounded broken-link crawl (40 URLs) |
| `a11y.spec.ts` | axe serious/critical = fail on home/pricing/auth (axe is a pinned devDependency, imported directly — no silent skip); visible keyboard focus |

## Last local run — 22 Dec 2026 (this VM, chromium, placeholder env)

**25 passed, 1 failed** (`npm run test:e2e`, ~1.3 min). The one failure is a
real product a11y issue, kept red on purpose:

- `a11y.spec.ts`: `/pricing` — axe `label-content-name-mismatch` (serious)
  on the two download buttons (`.ghost.btn:nth-child(3/4)`, Windows
  `Ceyo-Setup-1.0.1.exe` and Android `Ceyo-1.7.11-55.apk` links): the
  `aria-label` ("Download Ceyo for Windows 10/11…", "Download Ceyo for
  Android…") does not contain the visible button text. Fix in product code
  (align aria-label with visible text or drop it); home + auth are clean.

Test-bug fixes made while activating (not product changes): canonical
`getAttribute` hung the full 60s timeout when no canonical link exists on
the local render (now `count()`-guarded — note: no canonical was present
locally on `/`/`/pricing`); sitemap assertion banned the substring
"lovable", which also matches the legitimate `/compare/lovable` slug (now
`lovable.app` host only); smoke counted third-party Google Fonts CSS
failures (sandbox proxy `ERR_TUNNEL_CONNECTION_FAILED`) as critical (now
same-origin critical requests only, still asserted with URL).

Lint — 22 Dec 2026: `npm run lint` completes in ~2m48s (it previously
crawled past 7 min unfinished because `.vercel/` build output, ~45MB, was
being linted; generated/artifact dirs are now in the eslint ignores) and
**fails with 46,651 problems (46,555 errors, 96 warnings) across 1,485
files** — 45,271 prettier formatting errors, 1,178
`@typescript-eslint/no-explicit-any`, plus react-refresh/exhaustive-deps
warnings. That is pre-existing product-code debt; clearing it means a
repo-wide `prettier --write` + `any` cleanup, which was out of scope here
and is **not** wired into CI as a required check until it is done (a
permanently-red gate gets ignored). `npm run lint:e2e` scopes eslint to
the test/config files and is green, so new gate code stays clean meanwhile.

Environment notes: webkit browser is **not** installed in this VM, so
`test:e2e:all` / the webkit-phone project was not run locally — chromium
only. The 1.66.x Chromium download also failed here (CDN connection reset
at ~90%, twice), which is why the exact pin is 1.65.1, whose Chromium
revision was already cached; CI downloads its own browser either way.

## CI

`.github/workflows/e2e.yml`: PR + nightly + manual, `npm ci`, Playwright
Chromium install, `npm run test:e2e` (same command as local; config starts
the dev server), trace/screenshot/video artifacts on failure only, 1 retry.
Still to do (repo settings / follow-ups, not code): make it a required
check, sharding and visual regression, authed suites with a CI-secret
test-account `storageState`, and a bundle-size budget job (critical CSS /
entry JS). Note the a11y failure above will keep this workflow red until
the pricing download buttons are fixed — that is the gate working.
