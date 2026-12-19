# Ceyo Project Map (Dec 19, 2026 audit)

## Surfaces
- `src/routes/` — TanStack file routes: marketing/SEO pages (pricing, guides, countries, legal), `/welcome`, auth callbacks, and `src/routes/api/**` server endpoints.
- `src/routes-app/` — React Router SPA (web.ceyo.si / native shell): `/` bot home, `/welcome`, `/auth`, `/onboarding`, `/settings/**`, `/library`, legal/company/docs. Guards: `routeHelpers.ProtectedRoute`, `OnboardingGate`.
- `src/pages/` — SPA pages grouped by domain (agent, auth, ceyo, onboarding, wallet, legal, company, docs).
- `src/lib/` — domain logic grouped by area (ceyo agent core, payments, wallet, channels, livekit, seo, guards). Server-only code uses `.server.ts` suffix.
- `src/components/` — UI grouped by area; `src/components/ui/` primitives.
- `supabase/migrations/` — applied migration history (never edit/rename applied files). `docs/sql/` — prepared SQL not yet in migration history; apply via Supabase then move into a timestamped migration.
- `android/`, `native-shell/` — Android app (si.ceyo.app). Google sign-in depends on OAuth Android clients per signing fingerprint (debug/upload/Play app-signing); do not change package/signing casually.

## Entry flow (canonical)
Guest: Welcome (`/welcome`, once per browser, `src/lib/welcomeGate.ts`) → signup (`/auth?mode=signup`) → onboarding name/username (after registration, saved to `profiles`) → home `/`.
Signed-in: home `/`; onboarding only if `profiles.onboarding_completed` is false.

## Rules to prevent future breakage
1. One canonical route per page; aliases (`/login`, `/signup`, `/chat`, `/referrals`) redirect/render the same page intentionally — keep them listed in AppRoutes only.
2. No mass file moves without import rewrite + tsc + build + route tests.
3. DB: every new table gets RLS enabled + explicit policies in the same migration; never apply `20261208015100` placeholder limits as-is.
4. Keys/secrets live in Supabase, not Lovable; publishing is Lovable, code source is GitHub main.
5. Pricing/design/wallet/Google sign-in changes need explicit approval + live verification.
