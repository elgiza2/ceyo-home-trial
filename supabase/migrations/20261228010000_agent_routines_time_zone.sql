-- Routines UI/server read agent_routines.time_zone; live DB was missing it
-- (raw 'column agent_routines.time_zone does not exist' leaked to users).
-- Client selects no longer require it; this restores the column so stored
-- time zones work again. Safe to re-run.
alter table public.agent_routines add column if not exists time_zone text;
