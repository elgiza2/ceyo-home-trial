-- Ceyo Part C audit Dec 24 2026 — PREPARE ONLY, NOT APPLIED. Idempotent.
-- Self-upgrade guards: profiles plan/trial/credits/referred_by, subscriptions
-- (no direct client writes), ceyo_api_keys plan/un-revoke/key cap, and
-- select-only billing tables. Extends docs/sql/20261222-review-loop-hardening
-- §1/§5/§6 (NOT applied as of Dec 22) — notably profiles_guard there does
-- NOT protect the credits column; this version does.
begin;

-- profiles guard (SECURITY INVOKER so current_user is the real caller;
-- definer RPCs/service_role pass, direct PostgREST as authenticated/anon is pinned)
do $$
declare
  cols text[] := array['plan','trial_ends_at','credits','referred_by'];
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

-- subscriptions: billing-only writes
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
    execute 'revoke insert, update, delete on public.subscriptions from authenticated, anon';
    execute 'alter table public.subscriptions enable row level security';
    if not exists (select 1 from pg_policies where schemaname='public'
                   and tablename='subscriptions' and policyname='subscriptions_owner_select') then
      execute 'create policy subscriptions_owner_select on public.subscriptions
               for select to authenticated using (user_id = auth.uid())';
    end if;
    execute 'grant select on public.subscriptions to authenticated';
    execute 'revoke all on public.subscriptions from anon';
  end if;
end $$;

-- ceyo_api_keys: plan pinned, revocation one-way, 10 active-key cap,
-- client update limited to (revoked_at, name), no client delete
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
    execute 'revoke update, delete on public.ceyo_api_keys from authenticated, anon';
    execute 'grant update (revoked_at, name) on public.ceyo_api_keys to authenticated';
    execute 'update public.ceyo_api_keys set plan = ''free'' where plan is distinct from ''free''';
  end if;
end $$;

-- billing/role tables: authenticated read-own only, never write
do $$
declare t text; owner_col text;
begin
  foreach t in array array['payment_orders','credit_transactions','user_roles',
                           'referral_events','referral_marketers','gift_cards'] loop
    if to_regclass('public.' || t) is not null then
      execute format('alter table public.%I enable row level security', t);
      execute format('revoke insert, update, delete on public.%I from authenticated, anon', t);
      execute format('revoke all on public.%I from anon', t);
    end if;
  end loop;
end $$;
commit;
notify pgrst, 'reload schema';
-- VERIFY as authenticated test user: update profiles set plan='ultra',credits=999999
-- -> unchanged; insert/update/delete subscriptions -> exception;
-- update ceyo_api_keys set plan='ultra' -> stays 'free'; un-revoke -> stays revoked.
