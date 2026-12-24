-- =====================================================================
-- STEP 00 — READ-ONLY VERIFY. Run FIRST, before any apply step.
-- Project: kcrssdgsefhpzoidlhhm. Nothing here writes.
-- HOW: in the Supabase SQL editor, highlight ONE numbered block (V1..V12)
-- at a time and Run it; save every result grid (screenshot or CSV export)
-- named 00-V<n>. Pasting the whole file at once only shows the last grid.
-- Expected outputs + STOP conditions: README.md section "Step 00".
-- Re-run this whole file after the last apply step (or use 10-final-verify).
-- =====================================================================

-- V1) public tables with RLS disabled. Expected before: list (the ~46).
--     Expected after step 04: 0 rows. Any row after = STOP, do not launch.
select c.relname as rls_disabled_table
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
order by 1;

-- V2) RLS enabled but NO policy at all (deny-all for clients; fine for
--     secret/server tables, a breakage risk for client tables).
--     Save the list; README names which ones are expected here.
select c.relname as rls_on_no_policy
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (select 1 from pg_policies p
                  where p.schemaname = 'public' and p.tablename = c.relname)
order by 1;

-- V3) permissive-true policies (public + storage). INSERT with qual='true'
--     is harmless ONLY if with_check is owner-scoped; every other row is a
--     finding. Expected after steps 04+08: only page_views INSERT (if kept)
--     and any Bo form-table INSERTs owned by the Bo lane. Anything else on
--     a sensitive table = STOP.
select schemaname, tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname in ('public', 'storage') and (qual = 'true' or with_check = 'true')
order by 1, 2, 3;

-- V4) anon/PUBLIC table AND column grants in public.
--     Expected after step 04: only page_views INSERT (anon+authenticated)
--     plus any Bo-lane form inserts. Any anon SELECT/UPDATE/DELETE on a
--     user/billing/secret table = STOP.
select table_name, grantee, privilege_type, 'table' as grant_kind, null as column_name
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
union all
select table_name, grantee, privilege_type, 'column', column_name
from information_schema.role_column_grants
where table_schema = 'public' and grantee in ('anon', 'PUBLIC')
order by 1, 2, 3;

-- V5) EXECUTE grantees on service-only RPCs. Expected after step 01:
--     grantee = service_role (and the function owner) ONLY, for every row.
--     Any PUBLIC/anon/authenticated row before step 01 = the C1/C2 hole is
--     live: run step 01 immediately, do not wait for the rest of the pack.
select p.proname, pg_get_function_identity_arguments(p.oid) as args,
       coalesce(r.rolname, 'PUBLIC') as grantee, p.prosecdef as security_definer
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
left join pg_roles r on r.oid = a.grantee
where n.nspname in ('public', 'billing_private') and a.privilege_type = 'EXECUTE'
  and p.proname in (
    'settle_payment_order','add_credits','grant_user_credits','deduct_credits',
    'charge_credits_once','refund_credits_once','charge_agent_usage',
    'record_trial_tokens','next_provider_key','get_image_provider_key',
    'take_agentsky_key','read_agentsky_api_key','store_agentsky_api_key',
    'read_telegram_bot_token','store_telegram_bot_token','read_kashier_credentials',
    'read_channel_credential','store_channel_credential','read_runtime_credential',
    'store_runtime_credential','wallet_encryption_key','save_wallet_once',
    'claim_agent_routines','claim_team_agent','claim_due_card_charges',
    'finish_card_charge','start_pro_trial','cancel_my_trial','start_card_trial',
    'begin_card_trial','cleanup_account_data','consume_channel_pairing',
    'consume_premium_image','consume_video_quota','create_gift_card_order',
    'create_kashier_promotional_order','create_kashier_intro_order',
    'create_kashier_ladder_order','subscription_discount',
    'subscription_intro_eligible','subscription_intro_step',
    'check_api_rate_limit_for','claim_agent_browser','consume_agentsky_free_video',
    'consume_free_wan_image','reserve_agentphone_call','finish_routine_run')
order by 1, 3;

-- V6) code-called RPCs that DO NOT EXIST live (absence in V5 is not proof
--     of safety). Expected: 0 rows, except my_free_referral_progress /
--     claim_free_referral_month before step 05 (the known 404). Any other
--     row = STOP and report the name; a missing service RPC breaks its flow.
select f as missing_rpc
from unnest(array[
  'settle_payment_order','add_credits','deduct_credits','charge_credits_once',
  'refund_credits_once','charge_agent_usage','record_trial_tokens',
  'next_provider_key','get_image_provider_key','take_agentsky_key',
  'read_agentsky_api_key','read_telegram_bot_token','read_kashier_credentials',
  'read_channel_credential','read_runtime_credential','wallet_encryption_key',
  'save_wallet_once','claim_agent_routines','claim_due_card_charges',
  'finish_card_charge','cancel_my_trial','start_card_trial','cleanup_account_data',
  'consume_channel_pairing','consume_premium_image','consume_video_quota',
  'create_gift_card_order','create_kashier_ladder_order','subscription_intro_step',
  'check_api_rate_limit','check_api_rate_limit_for','claim_agent_browser',
  'reserve_agentphone_call','finish_routine_run','redeem_gift_card',
  'my_referral_summary','my_free_referral_progress','claim_free_referral_month',
  'agent_usage_status','get_credit_overview','charge_own_credits',
  'open_own_usage_turn','settle_own_usage_turn','complete_onboarding',
  'create_bots_guarded','open_bot_thread','search_people','my_people_threads',
  'has_role','has_paid_plan','is_people_member']) as f
where not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                  where n.nspname = 'public' and p.proname = f)
order by 1;

-- V7) user-facing RPC grantees. Expected after step 01: authenticated +
--     service_role only (get_invite_details may also have anon: token-gated,
--     called before sign-in; has_role/has_paid_plan/is_people_member are
--     called from RLS policies and must stay executable by authenticated).
select p.proname, coalesce(r.rolname, 'PUBLIC') as grantee
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
left join pg_roles r on r.oid = a.grantee
where n.nspname = 'public' and a.privilege_type = 'EXECUTE'
  and p.proname in (
    'redeem_gift_card','my_referral_summary','my_free_referral_progress',
    'claim_free_referral_month','agent_usage_status','get_credit_overview',
    'charge_own_credits','open_own_usage_turn','settle_own_usage_turn',
    'check_api_rate_limit','complete_onboarding','create_bots_guarded',
    'open_bot_thread','open_direct_thread','search_people','my_people_threads',
    'people_unread_counts','my_card_billing','cancel_my_card_billing',
    'my_device_sessions','reserve_free_video_call_minute','edit_own_message',
    'delete_own_message','get_invite_details','accept_conversation_invite',
    'has_role','has_paid_plan','is_people_member')
order by 1, 2;

-- V8) storage buckets + object policies. Expected after step 08 (operator
--     decision): public = false for agent-artifacts, agent-files,
--     agent-workspace, people-media, public. Any bucket public=true that
--     holds user files = finding; record it, do not flip it before README
--     step 08 decision. True-qual storage policies = STOP for step 08.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets order by 1;
-- (run the next select separately)
-- select policyname, cmd, roles, qual, with_check from pg_policies
-- where schemaname = 'storage' and tablename = 'objects' order by 1;

-- V9) schema drift + guard triggers + sensitive profile columns.
--     Expected after steps 02/03/05: cancel columns present, attribution
--     columns present, all four triggers present.
select table_name, column_name from information_schema.columns
where table_schema = 'public' and (
  (table_name = 'subscriptions' and column_name in ('cancel_at_period_end','cancelled_at','status'))
  or (table_name = 'payment_orders' and column_name in ('attribution','billing_country'))
  or (table_name = 'profiles' and column_name in
      ('plan','credits','trial_ends_at','referred_by','attribution','onboarding_completed'))
  or (table_name = 'gift_cards' and column_name in ('expires_at','revoked_at')))
order by 1, 2;
-- (run separately)
-- select tgname, tgrelid::regclass as on_table from pg_trigger
-- where tgname in ('profiles_guard','subscriptions_guard','ceyo_api_keys_guard',
--                  'subscriptions_clear_cancel_on_extend') and not tgisinternal;

-- V10) prerequisites the apply steps assume. Every row returned here is a
--      STOP for the named step (see README): duplicate subscriptions per
--      user (steps 05/06/07 upserts), duplicate gift codes (07),
--      duplicate referral marketer per owner (05), duplicate
--      payment_events.polar_event_id (09 unique index), gift statuses
--      outside the new check (07), missing billing_private schema (07
--      creates it, so INFO only).
select 'dup_subscriptions_user' as check_name, count(*)::text as detail
from (select user_id from public.subscriptions group by 1 having count(*) > 1) s
union all
select 'dup_gift_code', count(*)::text
from (select code from public.gift_cards group by 1 having count(*) > 1) g
union all
select 'dup_referral_marketer_owner', count(*)::text
from (select owner_id from public.referral_marketers group by 1 having count(*) > 1) r
union all
select 'gift_status_values', coalesce(string_agg(distinct status, ','), '(none)')
from public.gift_cards
union all
select 'billing_private_schema', case when exists
  (select 1 from pg_namespace where nspname = 'billing_private')
  then 'present' else 'MISSING (step 07 creates it)' end;

-- V11) payment_events duplicates + index prerequisite columns.
--      dup rows > 0 = STOP for the 09 unique index until deduped by hand.
--      Each 'missing column' row = skip only that one index in step 09.
select polar_event_id, count(*) as dup_count
from public.payment_events
where polar_event_id is not null
group by 1 having count(*) > 1;
-- (run separately)
-- select t.tbl, t.col from (values
--   ('conversations','user_id'),('conversations','created_at'),
--   ('messages','conversation_id'),('messages','created_at'),('messages','role'),
--   ('bots','owner_id'),('subscriptions','user_id'),('subscriptions','status'),
--   ('agent_usage_operations','user_id'),('agent_usage_operations','created_at'),
--   ('api_rate_limits','window_start'),('payment_orders','attribution'),
--   ('profiles','attribution'),('payment_events','polar_event_id')
-- ) as t(tbl, col)
-- where not exists (select 1 from information_schema.columns c
--   where c.table_schema = 'public' and c.table_name = t.tbl and c.column_name = t.col);

-- V12) views (security_invoker?), MFA restrictive policies, default
--      privileges that auto-grant new tables, and public tables with no
--      owner column and no policy (step 04 catch-all cannot scope these;
--      each one needs an operator decision before step 04).
select c.relname as view_name, c.reloptions
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('v', 'm') order by 1;
-- (run each separately)
-- select tablename, policyname, permissive, cmd, qual from pg_policies
-- where schemaname = 'public' and permissive = 'RESTRICTIVE' order by 1, 2;
-- select defaclrole::regrole as owner_role, defaclnamespace::regnamespace as schema,
--        defaclobjtype, defaclacl from pg_default_acl;
-- select c.relname as unscoped_table
-- from pg_class c join pg_namespace n on n.oid = c.relnamespace
-- where n.nspname = 'public' and c.relkind = 'r'
--   and not exists (select 1 from information_schema.columns col
--     where col.table_schema = 'public' and col.table_name = c.relname
--       and col.column_name in ('user_id','owner_id','owner_user_id','created_by',
--                               'blocker_id','purchaser_id','sender_id'))
--   -- profiles (id = owner) and the explicitly handled tables in step 04
--   -- may appear here; README lists the expected names.
--   and not exists (select 1 from pg_policies p
--     where p.schemaname = 'public' and p.tablename = c.relname)
-- order by 1;
