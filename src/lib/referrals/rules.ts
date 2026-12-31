/** Browser-safe referral rules shared by the landing page, the app and the Telegram bot. */

/** Subdomain → marketer code. matra.ceyo.app → "matra". */
export const MARKETER_HOSTS: Record<string, string> = { "matra.ceyo.app": "matra" };

export const REF_STORAGE_KEY = "ceyo_ref";

export function marketerCodeForHost(host: string): string | null {
  const h = host.toLowerCase().replace(/:\d+$/, "").replace(/^www\./, "");
  return MARKETER_HOSTS[h] ?? null;
}

/** Only lowercase letters/digits, 2-32 chars. */
export function cleanRefCode(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const v = raw.trim().toLowerCase();
  return /^[a-z0-9]{2,32}$/.test(v) ? v : null;
}

export type OperatorRole = "admin" | "marketer";
export type OperatorRow = { username: string; role: string; marketer_code: string | null };

/** Telegram usernames are case-insensitive; the bot trusts only listed accounts. */
export function resolveOperator(username: string | undefined, rows: OperatorRow[]): { role: OperatorRole; code: string | null } | null {
  const u = (username ?? "").trim().replace(/^@/, "").toLowerCase();
  if (!u) return null;
  const row = rows.find((r) => r.username.toLowerCase() === u);
  if (!row) return null;
  if (row.role === "admin") return { role: "admin", code: null };
  if (row.role === "marketer" && row.marketer_code) return { role: "marketer", code: row.marketer_code };
  return null;
}

/** Marketer's cut of a paid amount, rounded to 2 decimals. */
export function marketerShare(amount: number, percent: number): number {
  return Math.round(amount * percent) / 100;
}

/** Unified referral ladder (one system, Hamza Dec 29):
 *  A referral counts only when the invited person actually pays the $1
 *  intro subscription. Every 5 paid referrals unlocks one reward stage:
 *  stage 1 = 15 free days, stage 2 = 15 more free days, then every stage
 *  after that = $10 of real usage credit, capped at $250 per user. */
export const REFERRALS_PER_REWARD = 5;
export const REFERRAL_FREE_DAYS = 15;
export const REFERRAL_CREDIT_USD = 10;
export const REFERRAL_CREDIT_CAP_USD = 250;

export type ReferralReward = { kind: "free_days"; days: number } | { kind: "credit"; usd: number };

/** Reward for a 1-based stage, given credit already claimed (cap-aware). */
export function referralRewardForStage(stage: number, creditClaimedUsd = 0): ReferralReward | null {
  if (stage <= 2) return { kind: "free_days", days: REFERRAL_FREE_DAYS };
  const remaining = REFERRAL_CREDIT_CAP_USD - Math.max(0, creditClaimedUsd);
  if (remaining <= 0) return null;
  return { kind: "credit", usd: Math.min(REFERRAL_CREDIT_USD, remaining) };
}

export function referralLadder(paidReferrals: number, claimedStages: number, creditClaimedUsd = 0) {
  const paid = Math.max(0, Math.floor(paidReferrals) || 0);
  const claimed = Math.max(0, Math.floor(claimedStages) || 0);
  const creditClaimed = Math.min(REFERRAL_CREDIT_CAP_USD, Math.max(0, creditClaimedUsd) || 0);
  const earnedStages = Math.floor(paid / REFERRALS_PER_REWARD);
  // Stages past the $250 credit cap are not claimable.
  let claimableStages = 0;
  let credit = creditClaimed;
  for (let stage = claimed + 1; stage <= earnedStages; stage++) {
    const reward = referralRewardForStage(stage, credit);
    if (!reward) break;
    claimableStages++;
    if (reward.kind === "credit") credit += reward.usd;
  }
  const nextStage = claimed + claimableStages + 1;
  return {
    paid,
    perReward: REFERRALS_PER_REWARD,
    earnedStages,
    claimedStages: claimed,
    claimableStages,
    inCurrentStep: paid % REFERRALS_PER_REWARD,
    remaining: REFERRALS_PER_REWARD - (paid % REFERRALS_PER_REWARD),
    creditClaimedUsd: creditClaimed,
    creditCapUsd: REFERRAL_CREDIT_CAP_USD,
    claimableReward: claimableStages > 0 ? referralRewardForStage(claimed + 1, creditClaimed) : null,
    nextReward: referralRewardForStage(nextStage, credit),
  };
}

/** Custom Telegram referral link: t.me/Ceyoai?start=ref_<code> */
export function telegramReferralLink(code: string): string | null {
  const c = cleanRefCode(code);
  return c ? `https://t.me/Ceyoai?start=ref_${c}` : null;
}
export function parseTelegramStartRef(text: string | null | undefined): string | null {
  const m = String(text ?? "").trim().match(/^\/start(?:@\w+)?\s+ref_([a-z0-9]{2,32})$/i);
  return m ? cleanRefCode(m[1]) : null;
}
