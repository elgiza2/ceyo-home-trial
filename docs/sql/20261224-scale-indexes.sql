-- Audit 6/8 (Dec 24 2026): hot-path indexes for ad-traffic scale.
-- Apply in Supabase SQL editor (project kcrssdgsefhpzoidlhhm) with the
-- batch publish. CONCURRENTLY cannot run inside a transaction block, so
-- run this file statement-by-statement / without BEGIN..COMMIT.
-- Every statement is IF NOT EXISTS and safe to re-run. Verify with the
-- SELECT at the end; do not claim applied until it returns the rows.

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_conversations_user_created
  ON public.conversations (user_id, created_at DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_messages_conversation_role_queued
  ON public.messages (conversation_id, role, created_at);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_bots_owner
  ON public.bots (owner_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_subscriptions_user_status
  ON public.subscriptions (user_id, status);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_agent_usage_operations_user_created
  ON public.agent_usage_operations (user_id, created_at DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_api_rate_limits_window
  ON public.api_rate_limits (window_start);

-- VERIFY (expect 7 rows; missing table = that index was skipped by error,
-- investigate before launch):
SELECT indexname FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname LIKE 'idx_%'
  AND indexname IN (
    'idx_conversations_user_created','idx_messages_conversation_created',
    'idx_messages_conversation_role_queued','idx_bots_owner',
    'idx_subscriptions_user_status','idx_agent_usage_operations_user_created',
    'idx_api_rate_limits_window')
ORDER BY indexname;
