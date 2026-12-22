# E2E regression suite (Playwright)

From the 22 Dec 2026 red-team audit §15. Before this, there was no e2e gate
at all — CI had routine/SEO workflows only.

## Run locally

```bash
npm install --no-save @playwright/test @axe-core/playwright
npx playwright install chromium webkit
npm run dev -- --host 127.0.0.1 --port 5173   # in another terminal
npx playwright test --project=chromium
```

`E2E_BASE_URL` defaults to `http://127.0.0.1:5173`. Production hosts are
refused by `playwright.config.ts` unless `E2E_ALLOW_PROD_READONLY=1` is set
for a deliberate read-only smoke. Suites never create accounts, never use a
real OTP, and intercept checkout traffic — no real charge is possible.

## Suites

| File | Covers |
|---|---|
| `smoke.spec.ts` | `/`, `/pricing`, `/auth`, `/guides`, `/compare`, `/countries` load, no console errors / failed critical requests; navigation + deep links from the sitemap |
| `responsive.spec.ts` | No horizontal overflow at 320/360/390/720/768/1024/1180/1440/1920; inspector never squeezes chat ≤360px (floor raised to 1440px); primary touch targets ≥44px |
| `pricing-seo.spec.ts` | $20/$60/$120 + "Free to start, no card", no 3-day-trial/token/lovable.app copy; canonical host, JSON-LD parses; robots/sitemap (22 countries, no .svg, no dupes); bounded broken-link crawl (40 URLs) |
| `a11y.spec.ts` | axe serious/critical = fail on home/pricing/auth; visible keyboard focus |

## CI

`.github/workflows/e2e.yml`: PR + nightly + manual, local dev server,
chromium project, trace/screenshot/video artifacts on failure only,
1 retry. Still to do (repo settings / follow-ups, not code): make it a
required check, add Playwright to devDependencies + lockfile, sharding and
visual regression, authed suites with a CI-secret test-account
`storageState`, and a bundle-size budget job (critical CSS / entry JS).
