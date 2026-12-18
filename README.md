# ceyo-shodi-internal-key-dec18-v4

Root cause: `public.ceyo_api_keys` (plus `ceyo_api_usage`,
`ceyo_api_jobs`) does not exist in Ceyo Supabase project
`kcrssdgsefhpzoidlhhm` — the DDL was only in
`docs/sql/20261217-ceyo-api.sql` marked "apply in SQL editor, not
migrations" and was never applied. Live proof: Shodi health
`ceyoMintLast 503 internal_key_unavailable_PGRST205`; api.ceyo.si
gateway (`authApiKey`) and the mint both use `supabaseAdmin` on the
same project, so no ceyo_live key can be created or verified until
the tables exist. No existing keys can break: the table is absent.

## Browser steps (exact)
1. Upload this zip to root of `main` in private
   `elgiza2/cosmic-momentum-compass` (same auto-apply extract flow
   as v1-v3), wait for the auto-apply commit.
2. Lovable project "Cosmic Momentum Compass": if it prompts to
   apply the new database migration
   `20261218113000_ceyo_api_tables.sql`, approve/apply it, then
   Publish.
3. If Lovable does not apply it: Supabase dashboard -> project
   `kcrssdgsefhpzoidlhhm` -> SQL Editor -> paste the full contents
   of `supabase/migrations/20261218113000_ceyo_api_tables.sql` ->
   Run. (Idempotent; safe to re-run. Do not use the magic link
   Hamza sent; use the already signed-in dashboard account.)
4. Verify: GET https://shodi.ceyo.si/health (first call mints) ->
   `ceyoConfigured:true`, `primaryProvider:"ceyo"`, no
   `ceyoMintLast` 503. Then a real chat message ->
   header `X-Waneesa-Provider: ceyo`, sane reply (not "ok").
   Mint throttle is 5 min per instance, so if health still shows
   the old 503 timestamp, wait for `ceyoMintLast.at` + 5 min and
   re-check before concluding failure.
