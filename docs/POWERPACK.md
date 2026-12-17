# Ceyo Powerpack (Dec 17, 2026) — not published yet

Six Grok-Bot-style features, isolated in `src/lib/ceyo/powerpack/`, each behind its own
env flag (off by default), reusing startup resources at $0:

| Feature | Existing base | Added | Resource |
|---|---|---|---|
| Free computer | E2B `runOnce`, browser tasks, desktop bridge | Persistent per-bot workspace, daily quotas (free 30m), idle auto-stop, snapshots | E2B pool key |
| Bot own email | Hostinger SMTP send | `<slug>@bots.ceyo.si` per bot, Cloudflare routing inbound -> bot task, guarded | Hostinger + Cloudflare, Svix events, Customer.io digest |
| Build iOS/Android apps | Code tools/artifacts | Expo scaffold generator (app.json/eas.json/screens/backend client), EAS build commands | EAS free / user Expo account |
| Built-in DB/auth/storage | Supabase (Ceyo itself) | Per-project prefixed tables + RLS SQL generator, storage paths, shared auth | Existing Supabase projects (no new project) |
| Joins meetings | LiveKit voice, Composio calendar | Meet/Zoom/Teams link parsing, LiveKit room, transcript + action items | LiveKit credits, Mongo/Voyage search over notes |
| Connect Codex/Claude/Antigravity/OpenCode | Provider pool | BYOK validation/routing, key hint only, encrypted storage table | User's own account/quota |

## To go live (parent/browser)
1. Publish zip (extraction to main) + Lovable publish; set flags `CEYO_POWERPACK_*=true` in Lovable secrets as each feature is verified.
2. Apply `docs/sql/20261217-powerpack.sql` via Lovable/Supabase.
3. Cloudflare Email Routing: `*@bots.ceyo.si` -> webhook `/api/bot-email-inbound` (route still to wire to `routeInbound`).
4. Wire tools into agent loop (`POWERPACK_TOOLS`) + settings UI for BYOK connect (secure entry) and bot email display. Design preview first for any UI.
5. Live tests: computer run twice (files persist), email in/out, scaffold -> EAS preview build, backend table + RLS deny-other-user, meeting join + notes, BYOK Claude/Codex call on user quota.
6. Pricing copy stays $20/$60/$120, no token numbers; computer minutes are plan quotas, not public token claims.
