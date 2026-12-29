# Ceyo Autonomous Operations Ecosystem (internal)

Internal system. Hamza does not operate it: it runs daily, applies only
safe reversible fixes, and the consolidated report (13:00 Africa/Cairo)
is delivered after those fixes, with pending approvals and unknowns
listed separately. Unknown is never reported as healthy.

## Architecture discovered / reused
- TanStack Start app on Vercel (fra1), Cloudflare Worker in front of
  ceyo.si/www/web/app/telegram, Supabase (Postgres + RLS) for data,
  provider keys in the server-only `provider_api_keys` pool (values are
  never read by guardians), agent jobs in `agent_jobs`/`long_runs`,
  computer/browser work in `computer_tasks`/`agent_browser_tasks`,
  memory in `agent_memories` (+ group/computer memory), tools via MCP
  tables + Composio, SEO landing/sitemap/robots on ceyo.si.
- Reused, not rebuilt: Performance (03:00), Security (04:00),
  Reliability (05:00), Observability (05:30), Quality (06:00), Backup
  (06:30), FinOps (07:00), Privacy (07:30), Product (08:00), Control
  Center consolidated report (09:00), one GitHub Actions OIDC scheduler
  (`control-center.yml`), server Cairo-window gate, unique
  `(scheduled_date, module)` dedupe row, pause/resume, run history and
  change records in `control_center_runs/state/changes` (migration in
  code; history persists once applied to production Supabase with owner
  approval).

## Ecosystem modules added (Africa/Cairo, daily)
| Time | Module | Real evidence |
|---|---|---|
| 09:30 | AI Agent & Multi-Agent Operations | agent_jobs/long_runs/team_tasks counts, stuck >2h, failed 24h |
| 10:00 | Cloud Computer, Browser & Resource | health API, computer/browser/sandbox/device/usage counts, stuck tasks |
| 10:30 | Sandbox, Isolation & Tool Execution | anonymous admin API must 401/403, MCP/sandbox/vault counts |
| 11:00 | Agent Memory & AI Evaluation | memory table counts only; eval runner not connected = unknown |
| 11:30 | AI Model & Provider | configured provider names + active rows (never values), health |
| 12:00 | SEO Technical / Structured / International | live robots, sitemap URL count, canonical, title, description, JSON-LD, hreflang |
| 12:30 | SEO Intelligence | sitemap size, duplicate titles; GSC/backlinks/rankings/AI-search unknown until connected |
| 13:00 | Ecosystem report | consolidated, after safe fixes |

## Safe automatic recovery (only)
- Retry a transient public probe once; record recovery as an applied fix.
- Existing performance cache warming / reliability bounded retries.
- Never automatic: spending, paid upgrades, deleting data, revoking or
  rotating credentials, auth/RLS changes, robots/canonical/URL changes,
  backlink purchases or outreach, terminating user sessions, destructive
  SQL, risky deploys. Those are pending-approval findings.
- No mass-generated SEO pages (the old seo-daily generator stays frozen).

## Honest unknowns / approvals needed
- Backup/restore verification and provider billing: need management /
  billing access; reported unknown, not healthy.
- Search Console, backlinks, rankings, AI-search visibility: need those
  sources connected; not fabricated.
- Live desktop interaction (mouse/keyboard/screenshot), cross-user and
  prompt-injection attack tests, AI quality evaluation: need isolated
  test environments / eval runner; not claimed from probes.
- Guardian history migration application on production Supabase and the
  production deployment reaching web.ceyo.si (Vercel daily limit) gate
  persisted history and the first real scheduled cycle.
