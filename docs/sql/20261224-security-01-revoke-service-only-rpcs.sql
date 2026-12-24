-- Ceyo Part C audit Dec 24 2026 — PREPARE ONLY, NOT APPLIED.
-- Critical fix: service-only SECURITY DEFINER RPCs must not be executable by
-- PUBLIC/anon/authenticated (Postgres default is PUBLIC execute; the Nov 30
-- migration defines settle_payment_order with no REVOKE). Idempotent:
-- revokes by name across every signature, no-ops for missing functions.
-- Server code calls all of these with the service-role key only.
begin;
do $$
declare fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'settle_payment_order','add_credits','grant_user_credits','deduct_credits',
      'charge_credits_once','refund_credits_once','charge_agent_usage',
      'record_trial_tokens','next_provider_key','get_image_provider_key',
      'take_agentsky_key','read_agentsky_api_key','store_agentsky_api_key',
      'read_telegram_bot_token','store_telegram_bot_token','read_kashier_credentials',
      'read_channel_credential','store_channel_credential','read_runtime_credential',
      'store_runtime_credential','wallet_encryption_key','save_wallet_once',
      'claim_agent_routines','claim_team_agent','claim_due_card_charges',
      'finish_card_charge','start_pro_trial','cancel_my_trial','create_gift_card_order',
      'create_kashier_promotional_order','create_kashier_intro_order',
      'create_kashier_ladder_order','subscription_discount','subscription_intro_eligible',
      'subscription_intro_step','check_api_rate_limit_for','claim_agent_browser',
      'consume_agentsky_free_video','consume_free_wan_image','reserve_agentphone_call',
      'finish_routine_run','has_paid_plan'
    )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.sig);
    execute format('grant execute on function %s to service_role', fn.sig);
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
-- VERIFY: run 00-verify-readonly.sql section 4; expect service_role only.
