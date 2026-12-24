-- =====================================================================
-- STEP 09 — Indexes, CONCURRENTLY, LAST. One statement at a time.
-- CONCURRENTLY cannot run inside a transaction block, and pasting this
-- whole file into the Supabase SQL editor wraps it in one — it WILL fail.
-- HOW: highlight exactly ONE numbered CREATE INDEX statement, Run, wait
-- for success, repeat. Skip any index whose table/column 00-V11 flagged
-- missing, and record the skip. STOP on the payment_events unique index
-- if 00-V11 showed duplicate polar_event_id rows (dedupe by hand first;
-- never delete payment events without Hamza's approval).
-- If a statement errors with "already exists" but the final VERIFY shows
-- indisvalid=false, the index is a failed-build leftover: run
--   DROP INDEX CONCURRENTLY public.<name>;
-- (single statement) then re-run its CREATE.
-- =====================================================================

-- 09.1
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_user_created
  ON public.conversations (user_id, created_at DESC);

-- 09.2
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at);

-- 09.3
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_conversation_role_queued
  ON public.messages (conversation_id, role, created_at);

-- 09.4
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bots_owner
  ON public.bots (owner_id);

-- 09.5 (skip if subscriptions.status missing per 00-V9/V11)
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_subscriptions_user_status
  ON public.subscriptions (user_id, status);

-- 09.6
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_agent_usage_operations_user_created
  ON public.agent_usage_operations (user_id, created_at DESC);

-- 09.7
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_api_rate_limits_window
  ON public.api_rate_limits (window_start);

-- 09.8 attribution (moved here from old 03/06 non-concurrent builds)
CREATE INDEX CONCURRENTLY IF NOT EXISTS payment_orders_attribution_source_idx
  ON public.payment_orders ((attribution -> 'first' ->> 'utm_source'))
  WHERE attribution IS NOT NULL;

-- 09.9
CREATE INDEX CONCURRENTLY IF NOT EXISTS profiles_attribution_source_idx
  ON public.profiles ((attribution -> 'first' ->> 'utm_source'))
  WHERE attribution IS NOT NULL;

-- 09.10 webhook idempotency unique index (moved here from old 04;
--       STOP if duplicates exist, see header)
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS payment_events_polar_event_id_uniq
  ON public.payment_events (polar_event_id)
  WHERE polar_event_id IS NOT NULL;

-- VERIFY (run alone, save as 09-verify): expect one row per index you ran,
-- every row indisvalid=true. A missing row = that index did not build;
-- indisvalid=false = failed build, drop + recreate as above. Do not claim
-- step 09 done from the CREATE messages alone.
SELECT i.relname AS indexname, x.indisvalid, x.indisready
FROM pg_index x
JOIN pg_class i ON i.oid = x.indexrelid
JOIN pg_namespace n ON n.oid = i.relnamespace
WHERE n.nspname = 'public' AND i.relname IN (
  'idx_conversations_user_created','idx_messages_conversation_created',
  'idx_messages_conversation_role_queued','idx_bots_owner',
  'idx_subscriptions_user_status','idx_agent_usage_operations_user_created',
  'idx_api_rate_limits_window','payment_orders_attribution_source_idx',
  'profiles_attribution_source_idx','payment_events_polar_event_id_uniq')
ORDER BY 1;

-- ROLLBACK per index (single statement each):
--   DROP INDEX CONCURRENTLY IF EXISTS public.<indexname>;
