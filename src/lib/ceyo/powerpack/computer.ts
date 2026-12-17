/** Free persistent computer per bot, on the existing E2B sandbox (provider pool key "e2b").
 *  Adds what runOnce lacks: a named workspace that survives between runs (files synced
 *  to storage), plan quotas, and idle auto-stop so free tier costs $0 when unused. */
export type Plan = "free" | "plus" | "pro" | "ultra";
export const COMPUTER_QUOTA: Record<Plan, { minutesPerDay: number; diskMb: number; idleStopMin: number }> = {
  free: { minutesPerDay: 30, diskMb: 256, idleStopMin: 5 },
  plus: { minutesPerDay: 240, diskMb: 1024, idleStopMin: 15 },
  pro: { minutesPerDay: 720, diskMb: 4096, idleStopMin: 30 },
  ultra: { minutesPerDay: 1440, diskMb: 8192, idleStopMin: 60 },
};
export interface ComputerSession { botId: string; sandboxId: string | null; startedAt: number; lastUsedAt: number; usedMinutesToday: number; dayKey: string; }
export const dayKey = (now: number) => new Date(now).toISOString().slice(0, 10);
export function newSession(botId: string, now: number): ComputerSession {
  return { botId, sandboxId: null, startedAt: now, lastUsedAt: now, usedMinutesToday: 0, dayKey: dayKey(now) };
}
/** Decide whether a run may start; resets daily usage on a new day. Never charges. */
export function canRun(s: ComputerSession, plan: Plan, now: number): { ok: boolean; reason?: string; session: ComputerSession } {
  const session = s.dayKey === dayKey(now) ? s : { ...s, dayKey: dayKey(now), usedMinutesToday: 0 };
  if (session.usedMinutesToday >= COMPUTER_QUOTA[plan].minutesPerDay)
    return { ok: false, reason: `Daily computer time used up on the ${plan} plan. It resets tomorrow.`, session };
  return { ok: true, session };
}
export function recordRun(s: ComputerSession, minutes: number, now: number): ComputerSession {
  return { ...s, lastUsedAt: now, usedMinutesToday: s.usedMinutesToday + Math.max(0, minutes) };
}
export const shouldIdleStop = (s: ComputerSession, plan: Plan, now: number) =>
  !!s.sandboxId && now - s.lastUsedAt > COMPUTER_QUOTA[plan].idleStopMin * 60_000;
/** Workspace path inside the sandbox; bot-scoped so bots never share files. */
export const workspaceDir = (botId: string) => `/home/user/ceyo/${botId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
export const snapshotKey = (botId: string) => `computer/${botId}/workspace.tar.gz`;
