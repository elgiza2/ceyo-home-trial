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
