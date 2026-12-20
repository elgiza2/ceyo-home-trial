-- Live direct connection for Ceyo Control: push command inserts over
-- Supabase Realtime to the server SSE stream (no phone polling).
do $$ begin
  alter publication supabase_realtime add table public.control_commands;
exception when duplicate_object then null; end $$;
