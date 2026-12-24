-- =====================================================================
-- STEP 10 — Final verify (read-only, ONE query, one grid). Run after
-- steps 01-09 and save as 10-final-verify. Every row must read PASS,
-- except rows marked DECISION/INFO which need the operator note in
-- README. Any FAIL = NO-GO, fix that step and re-run this file.
-- =====================================================================
select check_name, verdict, detail from (
  select 'rls_disabled_non_bo' as check_name,
    case when count(*) = 0 then 'PASS' else 'FAIL' end as verdict,
    coalesce(string_agg(c.relname, ','), 'none') as detail
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname='public' and c.relkind='r' and not c.relrowsecurity
    and c.relname not like 'bo\_%'
  union all
  select 'service_rpc_client_execute',
    case when count(*) = 0 then 'PASS' else 'FAIL' end,
    coalesce(string_agg(distinct p.proname || ':' || coalesce(r.rolname,'PUBLIC'), ','), 'none')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
  left join pg_roles r on r.oid = a.grantee
  where n.nspname in ('public','billing_private') and a.privilege_type='EXECUTE'
    and coalesce(r.rolname,'PUBLIC') in ('PUBLIC','anon','authenticated')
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
  union all
  select 'guard_triggers',
    case when count(*) = 4 then 'PASS' else 'FAIL' end,
    coalesce(string_agg(tgname, ','), 'none') || ' (expect 4)'
  from pg_trigger
  where tgname in ('profiles_guard','subscriptions_guard','ceyo_api_keys_guard',
                   'subscriptions_clear_cancel_on_extend') and not tgisinternal
  union all
  select 'drift_columns_and_rpcs',
    case when count(*) = 4 then 'PASS' else 'FAIL' end,
    count(*)::text || '/4 present'
  from (
    select column_name as x from information_schema.columns
    where table_schema='public' and table_name='subscriptions'
      and column_name in ('cancel_at_period_end','cancelled_at')
    union all
    select proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public'
      and proname in ('my_free_referral_progress','claim_free_referral_month')
  ) s
  union all
  select 'true_policies_sensitive',
    case when count(*) = 0 then 'PASS' else 'FAIL' end,
    coalesce(string_agg(tablename || ':' || policyname, ','), 'none')
  from pg_policies
  where schemaname='public' and cmd in ('SELECT','UPDATE','DELETE','ALL')
    and (qual='true' or with_check='true')
    and tablename in ('profiles','subscriptions','bots','conversations','messages',
      'vault_items','payment_orders','gift_cards','user_roles','ceyo_api_keys',
      'agent_documents','agent_artifacts','provider_api_keys','wallet_operations',
      'people_messages','people_threads','people_thread_members','workspaces')
  union all
  select 'anon_grants_sensitive',
    case when count(*) = 0 then 'PASS' else 'FAIL' end,
    coalesce(string_agg(distinct table_name || ':' || privilege_type, ','), 'none')
  from information_schema.role_table_grants
  where table_schema='public' and grantee in ('anon','PUBLIC')
    and table_name not like 'bo\_%' and table_name <> 'page_views'
  union all
  select 'storage_buckets_private',
    case when count(*) filter (where public and id <> 'public') = 0
         then 'PASS' else 'FAIL' end,
    coalesce(string_agg(id || '=' || public::text, ','), 'no buckets found')
  from storage.buckets
  where id in ('agent-artifacts','agent-files','agent-workspace','people-media','public')
  union all
  select 'public_bucket_decision', 'DECISION',
    coalesce((select 'public=' || public::text from storage.buckets where id='public'),
             'bucket public missing')
  union all
  select 'indexes_valid',
    case when count(*) > 0 and count(*) filter (where not x.indisvalid) = 0
         then 'PASS' else 'FAIL' end,
    count(*)::text || ' indexes, ' ||
    (count(*) filter (where not x.indisvalid))::text || ' invalid'
  from pg_index x join pg_class i on i.oid = x.indexrelid
  join pg_namespace n on n.oid = i.relnamespace
  where n.nspname='public' and i.relname in (
    'idx_conversations_user_created','idx_messages_conversation_created',
    'idx_messages_conversation_role_queued','idx_bots_owner',
    'idx_subscriptions_user_status','idx_agent_usage_operations_user_created',
    'idx_api_rate_limits_window','payment_orders_attribution_source_idx',
    'profiles_attribution_source_idx','payment_events_polar_event_id_uniq')
) checks
order by check_name;
