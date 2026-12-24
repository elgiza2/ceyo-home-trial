# Ceyo audit publish — SQL order, operator steps, live verification

Compiled Dec 24, 2026 from: `~/workspace/ceyo-audit-dec24/security/REPORT.md`
(+ `partB/partC`), `billing/report.md`, `qa/QA-REPORT-3of4.md`,
`seo/report.md`, `seo/REPORT.md`, `seo/analytics-perf.md`, and the SQL files
themselves. **Nothing here has been applied or published.** $0, read-only
compilation. Full SQL bodies are NOT pasted below (except the read-only
verify file in §1, verbatim as requested) — the parent embeds them from the
exact paths given.

> ⚠️ **Do not apply the SQL in filename order, and do not apply every file.**
> Three overlaps make naive ordering actively harmful (details §2):
> `cancel_at_period_end` is created identically by 4 files;
> `billing_private.redeem_gift_card` is replaced by 2 files where the QA one
> is an older subset — applying it *after* the billing one silently regresses
> expiry/revoke/rate-limit; `settle_payment_order` is replaced by billing
> hardening and must end up revoked from PUBLIC/anon/authenticated.

---

## 1. FIRST: read-only DB verification (before any fix SQL)

Run in the Supabase SQL editor, **save the full output** — it decides
C1/C2/H1/H2/H3 (security REPORT §5.1). Source file:
`/tmp/merge-audit/security/sql/00-verify-readonly.sql`
(same file at `~/workspace/ceyo-audit-dec24/security/sql/00-verify-readonly.sql`).
Exact text:

```sql
-- Ceyo Part C audit Dec 24 2026 — READ-ONLY verify. NOT APPLIED by author.
-- Run in Supabase SQL editor BEFORE any fix file; save output.
-- 1) public tables with RLS disabled
select c.relname as rls_disabled from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind='r' and not c.relrowsecurity order by 1;
-- 2) permissive-true policies (INSERT qual=true is harmless if with_check is owner-scoped)
select tablename,policyname,cmd,roles,qual,with_check from pg_policies
where schemaname in ('public','storage') and (qual='true' or with_check='true')
order by 1,2;
-- 3) anon/PUBLIC table grants
select table_name,grantee,privilege_type from information_schema.role_table_grants
where table_schema='public' and grantee in ('anon','PUBLIC') order by 1,2,3;
-- 4) EXECUTE grants on dangerous RPCs (expect service_role only)
select p.proname, pg_get_function_identity_arguments(p.oid) as args,
       coalesce(r.rolname,'PUBLIC') as grantee, p.prosecdef as security_definer,
       p.proconfig as config
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
cross join lateral aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
left join pg_roles r on r.oid=a.grantee
where n.nspname='public' and a.privilege_type='EXECUTE'
  and p.proname in ('settle_payment_order','add_credits','grant_user_credits',
   'deduct_credits','charge_credits_once','refund_credits_once','charge_agent_usage',
   'record_trial_tokens','next_provider_key','get_image_provider_key','take_agentsky_key',
   'read_agentsky_api_key','read_telegram_bot_token','read_kashier_credentials',
   'read_channel_credential','read_runtime_credential','store_runtime_credential',
   'store_channel_credential','store_telegram_bot_token','store_agentsky_api_key',
   'wallet_encryption_key','save_wallet_once','claim_agent_routines','claim_team_agent',
   'claim_due_card_charges','finish_card_charge','start_pro_trial','cancel_my_trial',
   'create_gift_card_order','create_kashier_promotional_order','subscription_discount',
   'has_paid_plan','has_role','my_free_referral_progress','claim_free_referral_month')
order by 1,3;
-- 5) buckets + storage policies
select id,name,public,file_size_limit,allowed_mime_types from storage.buckets order by 1;
select policyname,cmd,roles,qual,with_check from pg_policies
where schemaname='storage' and tablename='objects' order by 1;
-- 6) schema drift: cancel columns + referral RPCs (42703 / PGRST202 evidence)
select column_name from information_schema.columns
where table_schema='public' and table_name='subscriptions'
  and column_name in ('cancel_at_period_end','cancelled_at');
select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and proname in
 ('my_free_referral_progress','claim_free_referral_month','my_referral_summary');
-- 7) guard triggers present?
select tgname,tgrelid::regclass from pg_trigger
where tgname in ('profiles_guard','subscriptions_guard','ceyo_api_keys_guard',
 'subscriptions_clear_cancel_on_extend') and not tgisinternal;
-- 8) views in public + security_invoker
select c.relname, c.reloptions from pg_class c
join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('v','m') order by 1;
```

### Expected results, per query

Legend: **[stated]** = expected result written in REPORT.md / the SQL file's
own comments. **[derived]** = not stated there; derived from the findings —
treat as the pass bar, and flag any deviation rather than assuming.

**Q1 — public tables with RLS disabled**
- Before fixes: unknown live; this is the deciding evidence for H2
  (46/60 core tables have no RLS *in the repo* outside the unapplied
  completeness file — live may differ) **[stated as unknown]**.
- Pass bar after `03-core-rls.sql`: **0 rows** **[derived]**. Any row left =
  that table is still exposed to PostgREST with whatever grants it has;
  `wallet_operations` in particular must not appear (untouched everywhere in
  repo, H2).

**Q2 — permissive-true policies (`qual='true'` or `with_check='true'`)**
- INSERT with `qual=true` is harmless **if** `with_check` is owner-scoped
  **[stated, SQL comment]**.
- Pass bar: **no SELECT/UPDATE/DELETE/ALL row with `qual='true'` or
  `with_check='true'` on any sensitive table** (profiles, subscriptions,
  bots, conversations, messages, vault_items, payment_orders, gift_cards,
  user_roles, ceyo_api_keys, agent_documents/artifacts/memories,
  provider_api_keys, wallet_operations, people_*) **[derived from
  03-core-rls §C drop list]**. Remember policies OR together: one wide live
  policy defeats every narrow one added later — review this output *before*
  applying 03 **[stated, 03 header]**.

**Q3 — anon/PUBLIC table grants in `public`**
- Pass bar: **0 rows for sensitive/billing/secret tables**; ideally 0 rows
  overall **[derived — no expected value stated]**. Every row returned needs
  a named justification before publish; an anon grant + RLS off (Q1) = public
  read/write.

**Q4 — EXECUTE grants on dangerous RPCs**
- Expected: **`service_role` only** for the service-only definer RPCs
  (settle_payment_order, credit grant/deduct/refund, provider/Kashier/
  Telegram secret readers, wallet_encryption_key, claim_*, trial, gift/
  promotional order creators, …) **[stated, SQL comment + 01 header]**.
  Any `PUBLIC`, `anon`, or `authenticated` grantee on those = C1/C2
  confirmed live (e.g. an unpaid order settleable free).
- Two listed names are **user-facing by design** and are the exception:
  `my_free_referral_progress` and `claim_free_referral_month` should show
  `authenticated` (+ service_role/owner) and must **not** show
  `PUBLIC`/`anon` **[derived from 05's revoke/grant lines]**. Before 05 is
  applied they will likely be absent entirely (see Q6).
- A listed function with **no rows at all** = it does not exist live
  (schema drift), not "safe" **[derived]**.
- `security_definer=true` with a `config` that lacks `search_path` on any
  row = flag it **[derived; partC says repo definer functions all set
  search_path]**.

**Q5 — storage buckets + storage.objects policies**
- Before fixes: if bucket `public` (and/or agent-artifacts, people-media,
  agent-files, agent-workspace) shows `public=true`, H3 is confirmed —
  `getPublicUrl` artifacts are world-readable forever **[stated, partC H3]**.
- Pass bar after `04-storage.sql` (only if Hamza approves, §3/§5):
  **all five buckets `public=false`**, and object policies owner/member
  scoped only, no `qual/with_check='true'` **[derived from 04 header]**.
- Save this output even if 04 is held: it is the evidence for the bucket
  decision.

**Q6 — schema drift: cancel columns + referral RPCs**
- Expected *before* fixes, matching the live errors: **0 rows** for
  `cancel_at_period_end`/`cancelled_at` (the 42703 / HTTP 400), and of the
  three RPCs only **`my_referral_summary`** present —
  `my_free_referral_progress`/`claim_free_referral_month` missing (the
  PGRST202 on /settings/free-subscription) **[stated, REPORT §1.1–1.2]**.
- Pass bar after `05-schema-drift-cancel-referral.sql`: **2 column rows +
  all 3 pronames** **[derived]**.

**Q7 — guard triggers present?**
- Expected before fixes: **0 rows** (guards live only in unapplied files)
  **[derived from REPORT H1/H5 + billing report decision #4]**.
- Pass bar after 02 + 05: **4 rows** — `profiles_guard`,
  `subscriptions_guard`, `ceyo_api_keys_guard`,
  `subscriptions_clear_cancel_on_extend` **[derived]**.

**Q8 — views in public + security_invoker**
- Expected: **0 rows** — "no views" in repo **[stated, REPORT §4]**.
- Any row returned: check `reloptions` contains `security_invoker=true`;
  a view without it runs with the owner's rights and bypasses RLS
  **[derived]**.

**Extra read-only pre-check (not in 00, required before billing hardening):**
duplicate `payment_events.polar_event_id` values would make its unique
index creation fail — run the dedupe query from that file's VERIFY block
first; expected **0 duplicate groups** before applying **[stated, billing
hardening header]**.

---

## 2. Ordered SQL apply list

Apply in **this** order (security REPORT §5 order, adjusted so the
last-writer-wins function replacements land correctly). "Verify after" is a
small read-only check, not the full body.

### Step 0 — `00-verify-readonly.sql` (read-only, §1)
`/tmp/merge-audit/security/sql/00-verify-readonly.sql` — decides
C1/C2/H1/H2/H3; save output. Also run the payment_events dedupe pre-check.

### Step 1 — security `05-schema-drift-cancel-referral.sql`
`/tmp/merge-audit/security/sql/05-schema-drift-cancel-referral.sql`
- Purpose: fixes both live errors — adds `subscriptions.cancel_at_period_end`
  + `cancelled_at`, `payment_orders.attribution`, clear-cancel-on-extend
  trigger, `referral_free_rewards` table, and the
  `my_free_referral_progress` / `claim_free_referral_month` RPCs (with
  no-downgrade + profiles.plan upward mirror fixes vs the Dec 23 draft).
- Idempotency: stated idempotent (IF NOT EXISTS / OR REPLACE / drop-policy-
  if-exists); safe to re-run.
- Verify after: Q6 → 2 columns + 3 RPCs; Q7 shows
  `subscriptions_clear_cancel_on_extend`.

### Step 2 — QA `20261222-attribution-and-cancel.sql` (only for its one unique piece)
`/tmp/merge-audit/qa/qa/fixes-main/docs/sql/20261222-attribution-and-cancel.sql`
- Purpose: campaign attribution on orders + self-serve cancel. **Overlap:**
  its cancel columns, attribution column, and clear-on-extend trigger are
  already created by Step 1 — the trigger function body is byte-equivalent
  (same normalized hash) in all 4 files that define it. Its only unique
  addition is `payment_orders_attribution_source_idx`.
- Idempotency: IF NOT EXISTS throughout; re-running after Step 1 is a
  harmless no-op except creating that index. (If the index is not wanted,
  this file can be skipped entirely — nothing else in it is needed.)
- Verify after: its own VERIFY block — 3 column rows
  (attribution + 2 cancel columns), 1 trigger row.

### Step 3 — subscriptions-cancel subset: **SKIP if Step 1 applied**
`/tmp/merge-audit/security/sql/20261224-subscriptions-cancel-at-period-end.sql`
- Purpose: subscriptions-only subset of the Dec 22 file; standalone fallback
  that fixes the 42703 on its own. Header itself says applying either file
  fixes the 400 and applying both is harmless.
- Idempotency: stated idempotent/safe to re-run — but redundant after
  Step 1/2. Only apply if 05 is being held back for some reason.
- Verify after (if applied): 2 cancel columns, 1 trigger; signed-in test
  account `GET /rest/v1/subscriptions?select=cancel_at_period_end` → 200,
  was 400/42703 **[stated in file]**.

### Step 4 — billing `20261224-billing-webhook-hardening.sql`
`/tmp/merge-audit/billing/docs/sql/20261224-billing-webhook-hardening.sql`
- Purpose: webhook/activation hardening — cancel columns again (idempotent
  repeat), unique index `payment_events_polar_event_id_uniq` for claim-first
  Dodo idempotency, `settle_payment_order` no-longer-extends-higher-plan
  (supersedes Dec 22 hardening), `create_kashier_ladder_order` pending-order
  reuse at full price (supersedes Dec 23 intro-ladder version).
- **Dependencies:** dedupe pre-check (Step 0) must be clean or index
  creation fails; requires `subscription_intro_step` and
  `payment_orders.billing_country` from the Dec 23 intro-ladder file —
  confirm both exist live before applying **[stated in header]**.
- Idempotency: columns/index IF NOT EXISTS, functions OR REPLACE; re-run
  safe once duplicates are gone. It revokes settle/ladder RPCs from
  PUBLIC/anon/authenticated itself.
- Verify after: its VERIFY block — 2 cancel columns, 1 index row;
  test-mode behaviour: settle Plus over active Ultra → Ultra period end
  unchanged; two identical full-price Kashier orders <30 min → same order id.

### Step 5 — QA `20261224-appsumo-redeem-no-downgrade.sql`: **only BEFORE Step 6, or skip**
`/tmp/merge-audit/qa/qa/fixes-main/docs/sql/20261224-appsumo-redeem-no-downgrade.sql`
- Purpose: `billing_private.redeem_gift_card` must not downgrade an active
  higher tier (Ultra + Plus code → stays Ultra, period extends).
- **Overlap — the dangerous one:** Step 6 is a stated superset of this file
  ("apply INSTEAD OF / AFTER"). Applying this file *after* Step 6 would
  overwrite `redeem_gift_card` with the older body and silently lose
  expiry/revoke, failed-attempt rate-limiting, and the `{ok:false,error}`
  contract. **Never apply it after Step 6.** Recommended: skip it; Step 6
  covers it.
- Idempotency: single CREATE OR REPLACE; re-run safe in isolation, unsafe
  in sequence (see above).
- Verify after (if applied): test account only — Ultra + Plus code stays
  ultra, period extends, second redeem of same code fails.

### Step 6 — billing `20261224-partc-appsumo-redeem-hardening.sql` (last word on redeem)
`/tmp/merge-audit/billing/docs/sql/20261224-partc-appsumo-redeem-hardening.sql`
- Purpose: AppSumo/gift redeem superset — no-downgrade + anti-hoarding +
  profile mirror + `expires_at`/`revoked_at`, failed-attempt rate limit
  (10/hr/account, 20/hr/code, sha256), already-redeemed-by-you message.
- **Contract change:** failures return `{ok:false,error:...}` instead of
  raising — must publish together with the matching client
  (`src/lib/payments/giftCards.ts`); older clients show an undefined plan on
  failure (no grant) **[stated in header]**. Apply in a test project first.
- Idempotency: IF NOT EXISTS columns/table/indexes, OR REPLACE function;
  re-run safe. Note Hamza decision still open: 3-redemptions/30-days cap
  vs AppSumo stacking terms (billing report decision #3).
- Verify after: its VERIFY list, test accounts/codes only — concurrent
  same-code redeem → exactly one ok; 11th wrong code in an hour →
  rate-limit error; expired/revoked code → error, status unchanged;
  Ultra + Plus code → stays ultra;
  `pg_get_functiondef('billing_private.redeem_gift_card(text)'::regprocedure)`
  matches this file before any code distribution.

### Step 7 — security `01-revoke-service-only-rpcs.sql` (after all function-creating SQL)
`/tmp/merge-audit/security/sql/01-revoke-service-only-rpcs.sql`
- Purpose: C1/C2 — revoke EXECUTE on service-only SECURITY DEFINER RPCs
  from PUBLIC/anon/authenticated, grant to service_role only.
- **Why here and not first:** Steps 4/6 replace `settle_payment_order` /
  `create_kashier_ladder_order`; running 01 after them guarantees the final
  ACLs. It is idempotent (revoke-by-name across signatures, no-ops for
  missing functions), so running it twice — once early per REPORT §5 order
  and once here — is also fine and arguably safer if publish is staged.
- Verify after: Q4 → service_role only (referral RPC exception, §1 Q4).

### Step 8 — security `02-billing-guards.sql`
`/tmp/merge-audit/security/sql/02-billing-guards.sql`
- Purpose: H1/H5 self-upgrade guards — `profiles_guard` (plan/trial/
  credits/referred_by pinned for direct client writes; note this version
  protects `credits`, the Dec 22 one did not), `subscriptions_guard` (no
  direct client writes), `ceyo_api_keys_guard` (plan/un-revoke/key cap),
  billing/role tables select-own only.
- Idempotency: stated idempotent (OR REPLACE + drop-trigger-if-exists).
- Verify after: Q7 shows the three guards; as an authenticated **test**
  user: `update profiles set plan='ultra',credits=999999` → unchanged;
  insert/update/delete on subscriptions → exception;
  `update ceyo_api_keys set plan='ultra'` → stays free, un-revoke stays
  revoked **[stated in file]**.

### Step 9 — security `03-core-rls.sql`
`/tmp/merge-audit/security/sql/03-core-rls.sql`
- Purpose: H2 — enable RLS + owner policies on core tables that have none
  in repo, service-only deny for secret tables, messages must belong to a
  conversation the caller owns; §C drops permissive-true
  SELECT/UPDATE/DELETE/ALL policies on the listed sensitive tables.
- **Dependencies:** review Step 0 Q2 output first (policies OR; INSERT
  policies deliberately left alone); an old wide messages policy may need
  manual drop by exact name from Q2/pg_policies **[stated in header]**.
- Idempotency: stated idempotent/guarded.
- Verify after: re-run Q1 (→ 0 rows), Q2 (→ no true SELECT/UPDATE/DELETE/
  ALL on sensitive tables), Q3.

### Step 10 — security `04-storage.sql`: **HOLD for Hamza's bucket decision (§3/§5)**
`/tmp/merge-audit/security/sql/04-storage.sql`
- Purpose: H3 — make all five buckets private (agent-artifacts,
  people-media, agent-files, agent-workspace, and the bucket literally
  named `public`) + owner/member object policies.
- **Warning [stated in header]:** setting `public` private **breaks
  existing `getPublicUrl` links** for agent-run artifacts until the edge
  tool switches to signed URLs. Do not apply silently / do not bundle it
  into the publish without Hamza's explicit approval.
- Idempotency: stated idempotent (on-conflict upsert, policy-exists checks);
  wider pre-existing storage policies still OR — review Q5 and drop
  true-permissive ones deliberately.
- Verify after (if approved+applied): Q5 → all `public=false`, owner/member
  policies only; then test artifact download + people-media signed URL with
  a test account, and confirm an old public URL now fails (expected break).

### Known gap not covered by any file above
- **MFA aal1 bypass (H4):** the restrictive-policy fix (`mfa_satisfied_gate`)
  lives in the unapplied Dec 22 review-loop file §10 and is **not** in this
  SQL set — applying everything above does not close H4 **[stated, partC]**.
- Hosted Auth config (OTP expiry/rate limits/JWT expiry/redirect allowlist/
  CAPTCHA) is dashboard state, not SQL — §3.

### Overlap summary (`cancel_at_period_end`)
Defined identically (columns + `subscriptions_clear_cancel_on_extend`
trigger, same normalized body) in: security 05, QA 20261222, billing
hardening, and the subscriptions-cancel subset. Any one of them fixes the
400; applying several is harmless. The only unique pieces are: referral
RPCs + rewards table (05 only), attribution source index (QA 20261222
only), settle/ladder functions + payment_events index (billing only).

---

## 3. Browser / Hamza steps (cannot be done from SQL or code publish)

1. **Cloudflare Always Use HTTPS** — dashboard: ceyo.si zone → SSL/TLS →
   Edge Certificates → Always Use HTTPS = ON. Code-side 301 already fixed
   (http→https, www→https apex one hop); this enforces it at the edge
   **[security REPORT §1.4, §5.5]**.
2. **Deploy Cloudflare worker-v2** — found at
   `~/workspace/ceyo-publish-worker/worker-v2.js` (not in `seo/`; header:
   "PREPARED LOCALLY, NOT DEPLOYED"). It sets `x-forwarded-host`
   (line 21) + `x-forwarded-proto`. **Required at publish:** without it the
   proxy strips the host, origin sees `ceyo.vercel.app`, host routing never
   fires for ceyo.si, and web.ceyo.si gets no noindex tag **[seo/report.md]**.
   Verify after deploy with the §4 web/settings checks.
3. **Bucket-public decision (Hamza)** — from Step 0 Q5 output: approve or
   hold `04-storage.sql`. Approving breaks existing public artifact links
   until signed URLs ship. **Do not break public links without Hamza's
   explicit approval** (§5 STOP).
4. **`oauth-authorize` verification** — the edge function is not in the repo;
   the client sends `user_id` in the body. In Supabase dashboard → Edge
   Functions: confirm the deployed function ignores `body.user_id`, derives
   the user from the Authorization JWT, and re-validates `redirect_uri` on
   approve (not only `info`); commit its source to
   `supabase/functions/oauth-authorize/`. If it trusts `user_id`, that's
   Critical (mint auth codes for any user). Until verified, third-party
   OAuth consent is unproven **[partB H4]**.
5. **Hosted Supabase Auth pin/verify** — OTP expiry, email/verify rate
   limits, JWT expiry, redirect allowlist = new `config.toml` (localhost
   removed, exact callback paths), CAPTCHA decision. Push config or set in
   Dashboard **[security REPORT §5.3]**.
6. **frontdesk.ceyo.si — separate publish route** (its own Vercel project;
   project name needs dashboard check). Two packages must be **merged**,
   neither is complete alone:
   - `~/workspace/ceyo-audit-dec24/qa/fixes-frontdesk/` — complete static
     site: index (+favicon/canonical/footer links), `privacy/`, `terms/`,
     favicon.png/ico. (No og tags, no robots/sitemap in this folder.)
   - `~/workspace/ceyo-audit-dec24/seo/frontdesk/` — `robots.txt`,
     `sitemap.xml`, `head-snippet.html` (canonical + og/twitter + Service
     JSON-LD $499/$249; og:image reuses ceyo.si/og-image.jpg for now).
   Deploy = QA folder + SEO robots/sitemap at root + head-snippet pasted
   into index.html head.
7. **shodi.ceyo.si — separate publish route** — apply the static-H1 fallback
   from `~/workspace/ceyo-audit-dec24/qa/fixes-shodi/index.html` to the
   **real source / scheduled expanded landing**, do **not** overwrite that
   landing with this app file; Vercel project serving shodi.ceyo.si needs
   dashboard check. (Live defect: 0 static `<h1>` outside `<script>`.)
8. **booking.ceyo.si DNS decision (Hamza)** — corrected finding: it is the
   planned Smart Booking Bot demo home, **do not delete the DNS record**.
   Route: Vercel team `elgizanewio-8265` → smart-booking-demo project →
   Settings → Domains → add `booking.ceyo.si`; Cloudflare ceyo.si zone: set
   the CNAME/verification record Vercel shows; wait Valid Configuration +
   SSL; curl expect 200 + "Smart Booking" title; only then swap
   `[DEMO_LINK]` in the (unsent) outreach drafts. Open Hamza decision:
   demo price conflict ($50/$99/$150 shown vs $499+$249 rule) before any
   outreach **[qa/booking-instructions.md]**.
9. **Env checks in Vercel (browser)** — `VITE_META_SECONDARY_DATASET_ID`
   must be **empty** in production (else events split across two Meta
   datasets); confirm `VITE_MIXPANEL_TOKEN` presence. GTM container contents
   (GA4 config/triggers mapping `ceyo_*` + new canonical names) can only be
   verified in GTM Preview / GA4 DebugView after publish **[seo REPORT]**.

---

## 4. Live curl verification checklist (after publish + SQL + worker-v2)

Run all; every line has an expected result. Authenticated checks need a
test account in a browser — curl alone cannot prove them (marked 🔐).

```bash
# --- Root: real content, canonical, h1, JSON-LD lowPrice 1 (not 20) ---
curl -s https://ceyo.si/ -o /tmp/root.html -w "%{http_code} %{size_download}\n"   # 200, >>19.5kB shell
grep -o '<link rel="canonical" href="[^"]*"' /tmp/root.html        # https://ceyo.si/
grep -o '<h1[^>]*>[^<]*' /tmp/root.html                             # non-empty h1
grep -o '"lowPrice":[^,]*' /tmp/root.html                           # 1 (USD) — and Egypt offer 350, highPrice 2100

# --- Docs: unique title/desc/canonical/h1 per page (was: identical 19kB shell) ---
for p in /docs /docs/get-started /docs/bots /docs/chat-and-collaboration \
         /docs/computer-and-apps /docs/skills-routines-and-automations \
         /docs/mobile /docs/shared-bots /docs/teams-and-enterprises; do
  echo "== $p"; curl -s "https://ceyo.si$p" | grep -o -E '<title>[^<]*|rel="canonical" href="[^"]*"|<h1[^>]*>[^<]*' | head -3
done
curl -s https://ceyo.si/docs/no-such-page | grep -o 'name="robots" content="[^"]*"'  # noindex, nofollow

# --- Pricing: self-canonical, Egypt prices, no stale prices ---
curl -s https://ceyo.si/pricing -o /tmp/pricing.html
grep -o '<link rel="canonical" href="[^"]*"' /tmp/pricing.html     # https://ceyo.si/pricing (NOT /en/pricing)
grep -o '"lowPrice":[^,]*' /tmp/pricing.html                        # 1
# Egypt regular prices 350 / 1,050 / 2,100 EGP (month 4+), intro $1/$2/$6;
# must NOT show 108 as a regular price, nor 1078/3234/6468, nor 499/699/75:
grep -nE '350|1,?050|2,?100' /tmp/pricing.html | head
grep -nE '1,?078|3,?234|6,?468' /tmp/pricing.html                 # expect: no output
curl -s https://ceyo.si/sitemap.xml -o /tmp/sm.xml; grep -c '<loc>' /tmp/sm.xml      # 696
grep -o '<loc>[^<]*/en/pricing</loc>' /tmp/sm.xml                  # expect: no output
grep -o '<loc>https://ceyo.si/refund</loc>' /tmp/sm.xml            # present

# --- Refund page + alias (was: soft-404 shell, not in sitemap) ---
curl -s https://ceyo.si/refund | grep -o -E '<title>[^<]*|rel="canonical" href="[^"]*"|<h1[^>]*>[^<]*'
curl -sI https://ceyo.si/refund-policy | grep -iE 'HTTP/|location' # 301 -> https://ceyo.si/refund

# --- web.ceyo.si noindex (needs worker-v2 x-forwarded-host) ---
curl -sI https://web.ceyo.si/ | grep -i 'x-robots-tag'             # noindex
curl -s https://web.ceyo.si/ | grep -o '<link rel="canonical" href="[^"]*"'  # https://ceyo.si/
curl -sI https://ceyo.si/settings | grep -iE 'HTTP/|location'      # 302 -> web.ceyo.si/settings (worker-v2 proof)

# --- Soft 404: real 404, not 200 shell ---
curl -s -o /dev/null -w "%{http_code}\n" https://ceyo.si/this-page-should-404-xyz   # 404
curl -s https://ceyo.si/this-page-should-404-xyz | grep -o 'name="robots" content="[^"]*"'  # noindex

# --- http -> https + www one hop ---
curl -sI http://ceyo.si/ | grep -iE 'HTTP/|location'               # 301 -> https://ceyo.si/
curl -sI http://www.ceyo.si/ | grep -iE 'HTTP/|location'           # 301 -> https://ceyo.si/ (one hop, no http intermediate)
curl -sI https://www.ceyo.si/ | grep -iE 'HTTP/|location'          # 301 -> https://ceyo.si/

# --- CSP must contain script-src (was: frame-ancestors/object-src/base-uri only) ---
curl -sI https://ceyo.si/ | grep -i 'content-security-policy'      # contains script-src 'self'
curl -sI https://web.ceyo.si/ | grep -i 'content-security-policy'  # same, behind the proxy too

# --- Analytics tags on static marketing HTML (consent-gated loader present) ---
# IDs must be present in the served HTML; tags must NOT fire pre-consent
# (browser check: no GTM/Meta/Clarity network calls before cookie accept).
for u in https://ceyo.si/ https://ceyo.si/pricing; do
  echo "== $u"; curl -s "$u" | grep -c 'GTM-NBZ77LRT\|1474535754148962\|ythzqtrpnz'   # > 0 (was 0)
done

# --- frontdesk (after its separate deploy, §3.6) ---
for p in / /privacy /terms /favicon.ico /favicon.png /robots.txt /sitemap.xml; do
  echo -n "$p "; curl -s -o /dev/null -w "%{http_code}\n" "https://frontdesk.ceyo.si$p"   # all 200
done
curl -s https://frontdesk.ceyo.si/ | grep -o -E 'rel="canonical" href="[^"]*"|property="og:title" content="[^"]*"|rel="icon"[^>]*'
curl -s https://frontdesk.ceyo.si/robots.txt                       # Allow: / + Sitemap line
curl -s https://frontdesk.ceyo.si/sitemap.xml                      # 1 URL: https://frontdesk.ceyo.si/

# --- shodi static H1 (after its separate publish, §3.7) ---
curl -s https://shodi.ceyo.si/ | grep -o '<h1[^>]*>[^<]*' | head -2  # static h1 outside <script> (was 0)

# --- booking (only after §3.8 decision + DNS) ---
curl -s https://booking.ceyo.si/ | grep -o '<title>[^<]*'          # 200 + Smart Booking title
```

🔐 **Authenticated test-account checks (browser, after SQL Steps 1–9):**
- `/settings/free-subscription` loads with ladder + share link, **no
  PGRST202** (RPCs exist now; claimable reflects real referrals).
- `/settings/subscription`: network tab shows
  `GET /rest/v1/subscriptions?select=cancel_at_period_end…` → **200, no
  400/42703**, and a recorded cancel survives reload.
- Egypt checkout quote (Egypt IP): regular 350/1,050/2,100 EGP, intro
  equivalent of $1/$2/$6; displayed payment methods = gateway methods
  (no "Vodafone Cash" shown if gateway is card-only); unknown country
  fails closed (503), no silent US fallback.
- GTM Preview / GA4 DebugView: `sign_up`, `begin_checkout`, `purchase`
  (transaction_id+value+currency+items), `appsumo_redeem` fire once each;
  Meta Test Events: PageView on SPA navigation, no duplicate dataset.

---

## 5. STOP list — Hamza approval required before doing

Do **not** do any of these on the back of this publish; each needs Hamza's
explicit approval for that exact action:

1. **Real $1 payment test** (intro-ladder month 1, real card/3DS) — the
   ladder is unproven end-to-end until this happens, and it stays unproven
   until Hamza approves spending it.
2. **Any real money transfer / charge / refund** — including Kashier/Dodo
   live-mode tests, renewal charges, and settling real orders.
3. **AppSumo real code redeem** — verify with test codes/accounts only;
   also pending Hamza decisions: which `redeem_gift_card` is live, code
   seeding method, 3-per-30-days cap vs stacking terms, Egypt intro EGP
   amounts (FX-equivalent vs fixed), non-Egypt USD checkout while Dodo is
   down, Free 500k > Plus 250k limits (billing report decisions #1–9).
4. **Bucket public → private** (`04-storage.sql`) if it breaks existing
   public artifact links — approve only with the Q5 output in hand and the
   signed-URL breakage accepted (§3.3).
5. **booking.ceyo.si activation + outreach** — DNS/Vercel domain add is
   Hamza's call, price conflict unresolved, outreach drafts unsent (§3.8).
6. **Distributing free subscriptions / referral ladder promotion** — SQL
   makes the RPCs exist; announcing/distributing is a separate Hamza gate.

---

*Sources: security REPORT.md §1/§2/§5 + partB H4 + partC H3/H4 + SQL file
headers/VERIFY blocks; billing report.md + both billing SQL headers;
qa QA-REPORT-3of4.md + booking-instructions.md + fixes-frontdesk/shodi
READMEs; seo report.md (re-curl block), REPORT.md, analytics-perf.md §1/§5;
worker-v2.js header + line 21. Expected results marked [derived] are not
stated in those sources.*
