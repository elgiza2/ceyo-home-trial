/**
 * Ceyo Telegram contest: share Ceyo, win GRAM.
 * Points only on real outcomes: confirmed signup = 1, first real task = 3,
 * paid Plus = 20. Self-referral impossible (DB check + code guard),
 * one referrer per referred user (PK), flagged rows score 0.
 * Tables: contest_participants / contest_referrals
 * (docs/sql/20261220-contest-referral.sql), service-role only.
 * Telegram identity is proven by validating WebApp initData HMAC with the
 * bot token (env TELEGRAM_CONTEST_BOT_TOKEN, server secret, never shipped).
 */
export const POINTS = { signup: 1, firstTask: 3, plus: 20 } as const;
export const PRIZES_GRAM = [50, 30, 20] as const;

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}
const code = () =>
  [...crypto.getRandomValues(new Uint8Array(6))]
    .map((b) => "ABCDEFGHJKMNPQRSTUVWXYZ23456789"[b % 31]).join("");

export type TelegramUser = { id: number; username?: string; first_name?: string };

/** Validate Telegram WebApp initData (HMAC-SHA256, WebAppData secret). */
export async function validateInitData(initData: string, botToken: string): Promise<TelegramUser | null> {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash"); if (!hash) return null;
    params.delete("hash");
    const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`).join("\n");
    const enc = new TextEncoder();
    const secretKey = await crypto.subtle.importKey("raw", enc.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const secret = await crypto.subtle.sign("HMAC", secretKey, enc.encode(botToken));
    const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, enc.encode(check));
    const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (hex !== hash) return null;
    const authDate = Number(params.get("auth_date") || 0);
    if (!authDate || Date.now() / 1000 - authDate > 86400) return null;
    const user = JSON.parse(params.get("user") || "null");
    return user?.id ? user : null;
  } catch { return null; }
}

/** Get or create the participant row (referral code) for a Ceyo user. */
export async function ensureParticipant(userId: string, tg?: TelegramUser | null) {
  const db = await admin();
  const { data: existing } = await db.from("contest_participants").select("*").eq("user_id", userId).maybeSingle();
  if (existing) {
    if (tg && existing.telegram_id !== tg.id) {
      await db.from("contest_participants")
        .update({ telegram_id: tg.id, telegram_username: tg.username ?? null }).eq("user_id", userId);
      existing.telegram_id = tg.id; existing.telegram_username = tg.username ?? null;
    }
    return existing;
  }
  for (let i = 0; i < 5; i++) {
    const { data, error } = await db.from("contest_participants")
      .insert({ user_id: userId, telegram_id: tg?.id ?? null, telegram_username: tg?.username ?? null, referral_code: code() })
      .select("*").single();
    if (!error) return data;
    if (!/referral_code/.test(error.message || "")) throw new Error(error.message);
  }
  throw new Error("Could not create referral code");
}

/** Attribute a new signup to a referral code. Idempotent, no self-referral. */
export async function claimReferral(referredUserId: string, referralCode: string) {
  const db = await admin();
  const clean = referralCode.trim().toUpperCase().slice(0, 16);
  const { data: referrer } = await db.from("contest_participants")
    .select("user_id").eq("referral_code", clean).maybeSingle();
  if (!referrer || referrer.user_id === referredUserId) return { ok: false };
  const { error } = await db.from("contest_referrals")
    .insert({ referred_user_id: referredUserId, referrer_user_id: referrer.user_id, code: clean });
  if (error && !/duplicate|unique/i.test(error.message || "")) throw new Error(error.message);
  return { ok: true };
}

/** Award first-task / Plus points exactly once (null timestamp guard). */
export async function awardEvent(referredUserId: string, event: "first_task" | "plus") {
  const db = await admin();
  const col = event === "first_task" ? "first_task_at" : "plus_at";
  await db.from("contest_referrals").update({ [col]: new Date().toISOString() })
    .eq("referred_user_id", referredUserId).is(col, null);
}

export function scoreRows(rows: any[]) {
  return rows.filter((r) => !r.flagged).reduce((s, r) =>
    s + POINTS.signup + (r.first_task_at ? POINTS.firstTask : 0) + (r.plus_at ? POINTS.plus : 0), 0);
}

/** My stats + top-10 leaderboard (masked names). */
export async function contestState(userId: string) {
  const db = await admin();
  const me = await ensureParticipant(userId);
  const { data: mine } = await db.from("contest_referrals").select("*").eq("referrer_user_id", userId);
  const { data: all } = await db.from("contest_referrals").select("*");
  const { data: parts } = await db.from("contest_participants").select("user_id,telegram_username");
  const names = new Map((parts ?? []).map((p: any) => [p.user_id, p.telegram_username]));
  const byRef = new Map<string, any[]>();
  for (const r of all ?? []) byRef.set(r.referrer_user_id, [...(byRef.get(r.referrer_user_id) ?? []), r]);
  const board = [...byRef.entries()]
    .map(([uid, rows]) => ({ uid, points: scoreRows(rows), signups: rows.filter((r) => !r.flagged).length }))
    .sort((a, b) => b.points - a.points);
  const rank = board.findIndex((b) => b.uid === userId) + 1;
  return {
    referralCode: me.referral_code,
    referralLink: `https://ceyo.si/?ref=${me.referral_code}`,
    telegramLinked: !!me.telegram_id,
    signups: (mine ?? []).filter((r: any) => !r.flagged).length,
    points: scoreRows(mine ?? []),
    rank: rank || null,
    prizesGram: PRIZES_GRAM,
    leaderboard: board.slice(0, 10).map((b, i) => ({
      rank: i + 1,
      name: names.get(b.uid) ? `@${names.get(b.uid)}` : "Ceyo user",
      points: b.points, signups: b.signups, isMe: b.uid === userId,
    })),
  };
}
