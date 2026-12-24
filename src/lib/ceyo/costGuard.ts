/**
 * Free-tier cost guard / kill-switches (Dec 24 2026).
 *
 * Does NOT change Hamza's free 500k tokens/day decision. It only gives
 * the operator env-controlled brakes that need no code deploy:
 *  - CEYO_FREE_CHAT_PAUSED=1   free chat returns a friendly pause reply
 *                              before any provider call (paid unaffected)
 *  - CEYO_CHAT_PAUSED_ALL=1    same for everyone (provider-cost emergency)
 *  - CEYO_FREE_CHAT_BURST_PER_5MIN   default 30, clamp 1..120
 *  - CEYO_PAID_CHAT_BURST_PER_5MIN   default 120, clamp 10..600
 * Env changes on Vercel still need a redeploy to take effect, but no
 * code change and no SQL.
 */

export type ChatCostGuard = {
  paused: boolean;
  burstPer5Min: number;
};

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (raw === undefined || raw.trim() === "") return fallback; // Number("")===0 bug
  const value = Number(raw);
  if (!Number.isInteger(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function chatCostGuard(
  isPaid: boolean,
  env: Record<string, string | undefined> = process.env,
): ChatCostGuard {
  const paused =
    env.CEYO_CHAT_PAUSED_ALL === "1" ||
    (!isPaid && env.CEYO_FREE_CHAT_PAUSED === "1");
  const burstPer5Min = isPaid
    ? clampInt(env.CEYO_PAID_CHAT_BURST_PER_5MIN, 120, 10, 600)
    : clampInt(env.CEYO_FREE_CHAT_BURST_PER_5MIN, 30, 1, 120);
  return { paused, burstPer5Min };
}

export const CHAT_PAUSED_MESSAGE =
  "Chat is paused for a short maintenance window. Your message is saved — please try again in a little while.";
