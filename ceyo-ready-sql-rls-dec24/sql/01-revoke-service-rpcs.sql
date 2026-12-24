-- =====================================================================
-- STEP 01 — Revoke client EXECUTE on service-only RPCs (C1/C2). FIRST
-- apply step: closes settle_payment_order / credits / secret readers even
-- if every later step stops. Idempotent: revoke-by-name across all
-- signatures, no-op for missing functions (00-V6 reports those).
-- Server code calls every function in list A with the service-role key
-- only (verified in src/ + supabase/functions/). List B is user-JWT RPCs:
-- anon/PUBLIC removed, authenticated kept. has_role / has_paid_plan /
-- is_people_member are deliberately NOT touched (RLS policies call them;
-- revoking authenticated would break policy evaluation).
-- =====================================================================
begin;
do $$
declare fn record;
begin
  -- A) service-only: service_role only.
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'billing_private') and p.proname in (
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
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.sig);
    execute format('grant execute on function %s to service_role', fn.sig);
  end loop;

  -- B) user-facing: authenticated + service_role, never anon/PUBLIC.
  --    (get_invite_details excluded: token-gated, called pre-sign-in.)
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'redeem_gift_card','my_referral_summary','agent_usage_status',
      'get_credit_overview','charge_own_credits','open_own_usage_turn',
      'settle_own_usage_turn','check_api_rate_limit','complete_onboarding',
      'create_bots_guarded','open_bot_thread','open_direct_thread',
      'search_people','my_people_threads','people_unread_counts',
      'my_card_billing','cancel_my_card_billing','my_device_sessions',
      'reserve_free_video_call_minute','edit_own_message','delete_own_message',
      'accept_conversation_invite','add_people_member','add_people_bot',
      'remove_people_member','remove_people_bot','people_thread_info',
      'create_people_group','join_people_invite','join_people_public_group',
      'leave_people_thread','mark_people_read','people_read_state',
      'people_group_invite','set_people_member_role','review_people_join_request',
      'update_people_group','update_people_group_controls','edit_people_message',
      'delete_people_thread_for_all','save_bot_group')
  loop
    execute format('revoke all on function %s from public, anon', fn.sig);
    execute format('grant execute on function %s to authenticated, service_role', fn.sig);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';

-- VERIFY (this grid is what you save as 01-verify): expect 0 rows.
select p.proname, coalesce(r.rolname, 'PUBLIC') as bad_grantee
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) a
left join pg_roles r on r.oid = a.grantee
where n.nspname in ('public', 'billing_private') and a.privilege_type = 'EXECUTE'
  and coalesce(r.rolname, 'PUBLIC') in ('PUBLIC', 'anon', 'authenticated')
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
order by 1, 2;

-- ROLLBACK: none that is safe. Re-granting any list-A function to
-- authenticated/anon reopens C1/C2. If a flow breaks, it was calling a
-- service RPC with a user JWT: fix the caller to use the service key.
