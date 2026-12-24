-- =====================================================================
-- STEP 03 — Self-upgrade guards (H1/H5). Idempotent.
-- profiles: plan/trial_ends_at/credits/referred_by/attribution pinned for
-- direct PostgREST callers (authenticated/anon). SECURITY INVOKER trigger:
-- current_user is the real caller; SECURITY DEFINER RPCs (settle, gift,
-- referral claim) and service_role pass through.
-- subscriptions: no direct client writes at all (trigger + revoked grants
-- + owner-select policy, so settings reads keep working).
-- ceyo_api_keys: plan pinned, revocation one-way, 10 active-key cap,
-- client UPDATE limited to (revoked_at, name), no client DELETE.
-- Billing/role tables: client writes revoked AND owner-select policy
-- created (the old file revoked writes without creating the select
-- policy, which would break CheckoutSheet order polling if no live
-- policy existed).
-- =====================================================================
begin;

do $$
declare
  cols text[] := array['plan','trial_ends_at','credits','referred_by','attribution'];
  c text; body text := '';
begin
  if to_regclass('public.profiles') is null then return; end if;
  body := ' if tg_op = ''INSERT'' then';
  foreach c in array cols loop
    if exists (select 1 from information_schema.columns where table_schema='public'
               and table_name='profiles' and column_name=c) then
      body := body || format(' new.%I := %s;', c,
        case c when 'plan' then '''free''' when 'credits' then '0' else 'null' end);
    end if;
  end loop;
  body := body || ' else';
  foreach c in array cols loop
    if exists (select 1 from information_schema.columns where table_schema='public'
               and table_name='profiles' and column_name=c) then
      body := body || format(' new.%I := old.%I;', c, c);
    end if;
  end loop;
  body := body || ' end if;';
  execute format($fn$
    create or replace function public.profiles_guard() returns trigger
    language plpgsql security invoker set search_path = public as $body$
    begin
      if current_user in ('authenticated','anon') then %s end if;
      return new;
    end $body$;
  $fn$, body);
  execute 'drop trigger if exists profiles_guard on public.profiles';
  execute 'create trigger profiles_guard before insert or update on public.profiles
           for each row execute function public.profiles_guard()';
end $$;

do $$ begin
  if to_regclass('public.subscriptions') is not null then
    execute $fn$
      create or replace function public.subscriptions_guard() returns trigger
      language plpgsql security invoker set search_path = public as $body$
      begin
        if current_user in ('authenticated','anon') then
          raise exception 'Subscriptions are managed by billing only';
        end if;
        return case when tg_op = 'DELETE' then old else new end;
      end $body$;
    $fn$;
    execute 'drop trigger if exists subscriptions_guard on public.subscriptions';
    execute 'create trigger subscriptions_guard before insert or update or delete
             on public.subscriptions for each row
             execute function public.subscriptions_guard()';
    execute 'alter table public.subscriptions enable row level security';
    execute 'revoke all on public.subscriptions from public, anon';
    execute 'revoke insert, update, delete on public.subscriptions from authenticated';
    execute 'grant select on public.subscriptions to authenticated';
    execute 'grant all on public.subscriptions to service_role';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='subscriptions'
                   and policyname='subscriptions_owner_select_audit') then
      execute 'create policy subscriptions_owner_select_audit on public.subscriptions
               for select to authenticated using (user_id = auth.uid())';
    end if;
  end if;
end $$;

do $$ begin
  if to_regclass('public.ceyo_api_keys') is not null then
    execute $fn$
      create or replace function public.ceyo_api_keys_guard() returns trigger
      language plpgsql security definer set search_path = public as $body$
      begin
        if auth.role() in ('authenticated','anon') then
          new.plan := 'free';
          if tg_op = 'INSERT' then
            new.revoked_at := null; new.last_used_at := null;
            if (select count(*) from public.ceyo_api_keys
                where user_id = new.user_id and revoked_at is null) >= 10 then
              raise exception 'API key limit reached (10 active keys)';
            end if;
          else
            new.last_used_at := old.last_used_at;
            new.key_hash := old.key_hash;
            new.user_id := old.user_id;
            if old.revoked_at is not null then new.revoked_at := old.revoked_at; end if;
          end if;
        end if;
        return new;
      end $body$;
    $fn$;
    execute 'drop trigger if exists ceyo_api_keys_guard on public.ceyo_api_keys';
    execute 'create trigger ceyo_api_keys_guard before insert or update
             on public.ceyo_api_keys for each row
             execute function public.ceyo_api_keys_guard()';
    execute 'alter table public.ceyo_api_keys enable row level security';
    execute 'revoke all on public.ceyo_api_keys from public, anon';
    execute 'revoke update, delete on public.ceyo_api_keys from authenticated';
    execute 'grant select, insert on public.ceyo_api_keys to authenticated';
    -- column update grant only if the columns exist (name may drift)
    if exists (select 1 from information_schema.columns where table_schema='public'
               and table_name='ceyo_api_keys' and column_name='name') then
      execute 'grant update (revoked_at, name) on public.ceyo_api_keys to authenticated';
    else
      execute 'grant update (revoked_at) on public.ceyo_api_keys to authenticated';
    end if;
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='ceyo_api_keys'
                   and policyname='ceyo_api_keys_owner_all_audit') then
      execute 'create policy ceyo_api_keys_owner_all_audit on public.ceyo_api_keys
               for all to authenticated
               using (user_id = auth.uid()) with check (user_id = auth.uid())';
    end if;
    execute 'update public.ceyo_api_keys set plan = ''free''
             where plan is distinct from ''free''';
  end if;
  if to_regclass('public.ceyo_api_usage') is not null then
    execute 'alter table public.ceyo_api_usage enable row level security';
    execute 'revoke all on public.ceyo_api_usage from public, anon';
    execute 'revoke insert, update, delete on public.ceyo_api_usage from authenticated';
    execute 'grant select on public.ceyo_api_usage to authenticated';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='ceyo_api_usage'
                   and policyname='ceyo_api_usage_owner_select_audit') then
      execute 'create policy ceyo_api_usage_owner_select_audit on public.ceyo_api_usage
               for select to authenticated using (user_id = auth.uid())';
    end if;
  end if;
end $$;

-- Billing/role tables: read-own only for clients, never write.
do $$
declare r record;
begin
  for r in select * from (values
    ('payment_orders','user_id = auth.uid()'),
    ('credit_transactions','user_id = auth.uid()'),
    ('user_roles','user_id = auth.uid()'),
    ('referral_events','user_id = auth.uid()'),
    ('referral_marketers','owner_id = auth.uid()'),
    ('gift_cards','purchaser_id = auth.uid() or redeemed_by = auth.uid()'),
    ('agent_trials','user_id = auth.uid()'),
    ('trial_token_usage','user_id = auth.uid()'),
    ('agent_usage_balances','user_id = auth.uid()'),
    ('agent_usage_operations','user_id = auth.uid()')
  ) as v(tbl, cond) loop
    if to_regclass('public.' || r.tbl) is not null then
      execute format('alter table public.%I enable row level security', r.tbl);
      execute format('revoke all on public.%I from public, anon', r.tbl);
      execute format('revoke insert, update, delete on public.%I from authenticated', r.tbl);
      execute format('grant select on public.%I to authenticated', r.tbl);
      execute format('grant all on public.%I to service_role', r.tbl);
      if not exists (select 1 from pg_policies where schemaname='public'
                     and tablename=r.tbl
                     and policyname=r.tbl || '_owner_select_audit') then
        execute format('create policy %I on public.%I for select to authenticated using (%s)',
                       r.tbl || '_owner_select_audit', r.tbl, r.cond);
      end if;
    end if;
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';

-- VERIFY (save as 03-verify): expect profiles_guard, subscriptions_guard,
-- ceyo_api_keys_guard (3 rows; fewer only if a table is missing live,
-- which 00-V9/V12 must already have flagged).
select tgname, tgrelid::regclass as on_table from pg_trigger
where tgname in ('profiles_guard','subscriptions_guard','ceyo_api_keys_guard')
  and not tgisinternal
order by 1;

-- ROLLBACK (reopens H1/H5; only to unbreak a proven flow, then re-apply):
--   drop trigger if exists profiles_guard on public.profiles;
--   drop trigger if exists subscriptions_guard on public.subscriptions;
--   drop trigger if exists ceyo_api_keys_guard on public.ceyo_api_keys;
-- Behavioural verify is the A/B test in README (self-upgrade attempts).
