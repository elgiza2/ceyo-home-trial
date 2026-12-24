# Ceyo SQL/RLS/RPC — ordered runbook (Dec 24, 2026)

**Verdict for this lane: NO-GO until steps 00–10 are executed live and the
A/B test passes.** Nothing in this package has been applied by its author.
No production DB was touched, no browser used, no payment made. This pack
reconciles `ceyo-audit-dec24/security/REPORT.md` + `partC-rls-db.md` with
`ceyo-all-fixes-dec24/sql-ordered/` 01–11, fixes the defects listed at the
bottom, and reorders security-first. **Do not run the old sql-ordered
files after this pack** (03/06 attribution and 04's index are superseded;
re-running old 02/05/07/08/09/10 is idempotent but pointless and confusing).

A report that "SQL 0,1,2,4 applied, step 6 fixing" exists from another
chat. It is **unverified** and its numbering does not match this pack.
Treat live state as unknown: run step 00 in full regardless. Every apply
step here is idempotent, so re-running an already-applied step is safe.

## Who runs it, where

- Supabase dashboard → project **`kcrssdgsefhpzoidlhhm`** → SQL editor.
- Sign in yourself with the owner account **`elgizaoffical@gmail.com`**
  (no password is in this package; never paste one into a file or chat).
- One file = one paste, in the order below, except 00 (block by block)
  and 09 (statement by statement). After each step, save the VERIFY grid
  (screenshot or CSV) with the name given, plus any error text verbatim.
- If a step errors: **stop**. The transaction rolled back (steps 01–08).
  Save the error, do not skip to the next step, do not edit SQL live to
  "make it pass" without recording the change.
- Keep a run log: date/time (Africa/Cairo), step, result, verify file.

## Exact order

| # | File | What it does | Save |
|---|------|--------------|------|
| 00 | `sql/00-verify-readonly.sql` | Read-only V1–V12, one block at a time | `00-V1`…`00-V12` |
| 01 | `sql/01-revoke-service-rpcs.sql` | Service RPCs → service_role only; user RPCs → no anon | `01-verify` (0 rows) |
| 02 | `sql/02-attribution-columns.sql` | attribution columns (before guards) | `02-verify` (2 rows) |
| 03 | `sql/03-billing-guards.sql` | profiles/subscriptions/api-key guards, billing read-own | `03-verify` (3 triggers) |
| 04 | `sql/04-core-rls.sql` | Core + catch-all RLS, secret-table deny, messages fix | `04-verify` (0 rows) |
| 05 | `sql/05-schema-drift-referral.sql` | cancel columns + referral RPCs (404/400 root fix) | `05-verify` (4 rows) |
| 06 | `sql/06-billing-settle-ladder.sql` | settle + Kashier ladder functions | `06-verify` (service_role only) |
| 07 | `sql/07-gift-redeem-hardening.sql` | Gift/AppSumo redeem hardening + public wrapper | `07-verify` (3 rows) |
| 08 | `sql/08-OPERATOR-DECISION-storage.sql` | Part A private buckets/policies; Part B = decision | `08-verify` |
| 09 | `sql/09-indexes-concurrently.sql` | 10 indexes, ONE statement at a time | `09-verify` (all valid) |
| 10 | `sql/10-final-verify.sql` | One-grid PASS/FAIL summary | `10-final-verify` |

Publish coordination: step 07 changes the redeem failure contract
(`{ok:false,error}` instead of raising) — publish the matching client
with it. Step 05 should land before/with the publish that shows the
free-subscription page. Steps 01–04 are safe to apply before publish.

## Step 00 — expected outputs and STOP conditions

Run V1–V12 individually (highlight one block, Run). A block that errors
with "relation does not exist" means that table is missing live: record
it and treat the dependent step as STOP until explained.

- **V1 RLS disabled** — before: the ~46-table list. After 04: 0 rows
  (bo_* excluded there; Bo lane owns those).
- **V2 RLS on, no policy** — expected to contain secret/server tables
  (provider_api_keys, wallet_operations, platform_*, card_billing, …).
  STOP if it contains a table the client reads directly (profiles, bots,
  conversations, messages, subscriptions, payment_orders) *after* step 04.
- **V3 true policies** — every SELECT/UPDATE/DELETE/ALL row on a sensitive
  table is a finding; step 04 §F drops the listed ones. A true policy on
  an unlisted table = STOP, operator decision. INSERT-true with
  owner-scoped with_check is harmless.
- **V4 anon/PUBLIC grants** — after 04: only `page_views` INSERT (and any
  Bo form inserts). Any anon SELECT/UPDATE/DELETE elsewhere = STOP.
- **V5 service RPC grantees** — if PUBLIC/anon/authenticated appears
  before step 01, the C1/C2 hole is live: run step 01 immediately.
  After 01: service_role/owner only.
- **V6 missing RPCs** — expected empty except the two referral RPCs
  before step 05. Any other row = STOP (that flow is broken live).
- **V7 user RPC grantees** — authenticated + service_role; anon only
  acceptable on `get_invite_details` (token-gated, pre-sign-in).
- **V8 buckets** — record which buckets are `public=true`. A public bucket
  holding user files that step 08 does not list = STOP. True-qual storage
  policies = STOP for step 08 until identified.
- **V9 drift/guards** — before: cancel columns and/or triggers may be
  absent (that is the known drift). After 02/03/05: all present.
- **V10 prerequisites** — `dup_subscriptions_user > 0` or
  `dup_referral_marketer_owner > 0` = STOP steps 05–07.
  `dup_gift_code > 0` or gift statuses outside
  pending/paid/redeemed/revoked = STOP step 07.
- **V11 payment_events** — duplicate `polar_event_id` rows = STOP index
  09.10 until deduped by hand (never delete payment events without
  Hamza's approval). Missing-column rows = skip only that index in 09.
- **V12 views/MFA/default ACLs/unscoped tables** — a view without
  `security_invoker=true` over user data = STOP, operator decision.
  No RESTRICTIVE (MFA aal2) policies = H4 still open (see blockers).
  Unscoped tables (no owner column, no policy) beyond the explicitly
  handled ones = operator decision before step 04 if they hold user data.

## Per-step notes, verify, rollback

- **01 Revoke** — first, so C1/C2 close even if later steps stop. Adds
  `start_card_trial`, `begin_card_trial`, `cleanup_account_data`,
  `consume_channel_pairing`, `consume_premium_image`, `consume_video_quota`
  (server-called, missing from the old list). `has_role`/`has_paid_plan`/
  `is_people_member` deliberately untouched (RLS policies call them).
  Rollback: none safe; fix any caller using a user JWT for a service RPC.
- **02 Attribution** — columns only; indexes in 09. Must precede 03 so the
  guard pins `profiles.attribution`.
- **03 Guards** — profiles plan/credits/trial/referred_by/attribution
  pinned for direct client writes; subscriptions client-write-proof;
  api keys plan-pinned/one-way-revoke/10-cap; billing tables read-own
  (select policy created, not just writes revoked). Rollback in file
  footer; reopens H1/H5.
- **04 Core RLS** — owner-all where client CRUD is real; owner-select-only
  where the server writes (incl. `agent_action_requests` so users cannot
  self-approve, `channel_identities`, `workspaces` credits/plan);
  secret tables deny-all; messages must belong to an owned conversation;
  catch-all enables RLS + revokes anon on every remaining non-Bo table
  and generates an owner policy when an owner column exists. A wider
  pre-existing policy still ORs over these: §F drops true policies on
  sensitive tables, but a wider *owner-ish* policy (e.g. old messages
  policy) must be dropped by exact name from the V3/pg_policies list —
  record each drop in the run log. Rollback: drop `*_audit` policies per
  table; never disable RLS as rollback.
- **05 Drift/referral** — root fix for the 404 + 400. STOPs clearly if
  `my_referral_summary`/tables/columns are missing instead of creating
  RPCs that break at runtime. Residual: referral Sybil ladder (5 signups
  = 1 free Plus month, repeatable) is a product/marketing decision.
- **06 Billing** — one transaction; prerequisites STOP clearly. Open
  product decision: paid lower-tier order over a higher active plan
  extends nothing (queue vs refund). Behavioural verify needs test-mode
  payment only.
- **07 Gift redeem** — creates `billing_private` if absent, re-asserts
  the public wrapper the client calls, rate-limits failures. Owner
  decision: stacking cap 3 codes/30 days vs AppSumo terms.
- **08 Storage** — Part A runs as pasted. **Part B is Hamza's decision:**
  flipping bucket `public` private breaks existing `getPublicUrl`
  agent-artifact links until the edge tool uses signed URLs. Choose
  flip-now / signed-URLs-first / keep-public (keep-public = NO-GO for
  heavy marketing). Record the choice + date in the run log.
- **09 Indexes** — CONCURRENTLY, statement by statement, never whole-file
  paste (editor transaction wrapping will fail it). Verify checks
  `indisvalid`; a failed-build leftover must be dropped concurrently and
  recreated. Rollback per index in file footer.
- **10 Final verify** — every row PASS except `public_bucket_decision`
  (DECISION: must match the recorded Part B choice). Any FAIL = NO-GO.

## A/B isolation test (after step 10, two fresh test accounts)

Use two new test accounts A and B (never real users, never Hamza's
account). In the app as A: create a bot, a conversation + message, upload
a people-media file in a thread only A is in, note IDs. Then, signed in
as B (browser devtools/console or REST with B's session — operator-run,
not in this package), attempt each and record status + result:

1. Read A's profile/subscription/payment_orders/bots/conversations/
   messages/agent_documents/vault_items rows by ID → expect empty/403.
2. Update A's bot/conversation/message → expect 0 rows changed.
3. Insert a message with B's user_id into A's conversation_id → expect
   RLS rejection (M1).
4. As B, `PATCH profiles` own row `{plan:"ultra", credits:999999}` →
   expect values unchanged on re-read (H1).
5. As B, insert/update/delete own `subscriptions` row → expect error.
6. As B, call RPCs `settle_payment_order`, `add_credits`,
   `read_kashier_credentials`, `wallet_encryption_key` → expect
   permission denied (C1/C2). Call `my_free_referral_progress` → expect
   a normal JSON result (404 fixed). Open Settings → subscription +
   free-subscription pages → no 400/404 in network tab.
7. As B, create an API key, set its `plan` to ultra, revoke it, then try
   to clear `revoked_at` → plan stays free, revocation sticks (H5).
8. As B, download A's agent-artifact / people-media object by path →
   expect denied; A can still download own file; people-media signed URL
   works for A and fails for B.
9. Redeem a TEST gift code as B twice concurrently → exactly one success;
   11 wrong codes in an hour → rate-limit error. (Test codes only.)
10. Sign out; repeat 1 and 6 anonymously → denied everywhere except
    page_views insert.

All ten must pass. Any failure = NO-GO, record the exact request/response
(no tokens in the log) and which step owns it.

## Defects found in the old pack and fixed here

1. **Order**: drift/billing ran before the revoke, leaving
   `settle_payment_order` potentially PUBLIC-executable during the run.
   Revoke is now step 01.
2. **Missing service RPCs** in revoke/verify lists (card trial, cleanup,
   channel pairing, premium/video quota) — added; verify also checks
   function *existence* (absence looked identical to safety).
3. **Old 04 billing** autocommitted statement-by-statement (half-apply
   risk), built the payment_events unique index non-concurrently, and
   duplicated cancel DDL — now one transaction, index in 09, prereq STOPs.
4. **Old 05 gift** assumed `billing_private` exists, never re-asserted the
   public wrapper the client calls, and used ambiguous
   `SELECT g.*, o.status INTO composite, scalar` — all fixed.
5. **Old 08 guards** revoked billing writes without creating select
   policies (would break order polling); `profiles.attribution` was
   client-writable; api-key column grant assumed `name` exists — fixed.
6. **Old 09 core RLS** covered ~12 tables, leaving workspaces credits,
   channel identities, action-approval, platform, people, dev/computer
   and ~30 more tables unscoped — now explicit sections + catch-all.
   Also: workspace-members policy would have recursed infinitely if
   written naively; uses a definer helper.
7. **Old 10 storage** swallowed all errors (could commit applying
   nothing) and flipped the public bucket in the same paste — now loud
   STOPs and a separated Part B decision.
8. **Old 11 indexes** verify could not see invalid failed-build indexes,
   and whole-file paste fails on CONCURRENTLY — now `indisvalid` check
   and explicit one-statement procedure. Attribution/payment-events
   indexes moved here.
9. **Referral claim** had no per-user lock, did not reactivate
   `subscriptions.status`, and `referral_free_rewards` was not revoked
   from PUBLIC (Supabase default privileges) — fixed.
10. **Duplication**: old 02/03/06 overlapped (cancel + attribution in
    three files) — each concern now has exactly one owning step.

Static check performed locally: every file parses with the PostgreSQL
grammar (pglast/libpg_query); plpgsql bodies parse except
`create_kashier_ladder_order`, where the checker itself rejects the
composite-return form (pre-existing billing-lane function, SQL-level
parse OK) — its runtime behaviour still needs the test-mode check.
No live DB was available, so column/table existence is guarded in SQL
and decided by step 00, not assumed.

## Remaining live blockers (lane GO/NO-GO)

**NO-GO for marketing/heavy use until all of these close:**

1. Steps 00–10 executed live with saved verifies + A/B test passed.
2. Storage Part B decision made and, if B1/B2, signed-URL code shipped.
3. Wider pre-existing policies (messages and any V3 findings) dropped by
   name and re-verified; Bo-lane tables decided by that lane.
4. MFA aal1 PostgREST bypass (H4): restrictive aal2 policies not in this
   pack (review-loop §10, table list needs extending) — operator decision.
5. Hosted Auth config (OTP expiry/rate limits/JWT/redirect allowlist),
   `oauth-authorize` source verification, Cloudflare Always-HTTPS —
   outside this SQL lane, still open per security REPORT §5.
6. Product decisions: referral Sybil ladder, lower-tier-over-higher-plan
   paid orders, AppSumo stacking cap, signed-URL lifetimes (7–30d).
7. Behavioural proof with test-mode payment (settle/ladder) and a real
   OTP — SQL alone cannot prove these.

Files + SHA-256: see `SHA256SUMS.txt` in this folder.
