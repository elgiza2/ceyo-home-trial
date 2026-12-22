/** Telegram-only auto-registration: bot /start and Mini App initData create
 *  the Ceyo account automatically. Main site/app sign-up is untouched. */

export type TelegramUser = { id: number; first_name?: string; last_name?: string; username?: string; language_code?: string };

const enc = new TextEncoder();
async function hmac(key: BufferSource, data: string) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

/** Verify Mini App initData per Telegram docs; returns the user or null. */
export async function verifyInitData(initData: string, botToken: string, maxAgeSeconds = 86400): Promise<TelegramUser | null> {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");
    if (!hash) return null;
    params.delete("hash");
    const authDate = Number(params.get("auth_date") ?? 0);
    const ageSeconds = Date.now() / 1000 - authDate;
    // Reject stale initData and implausibly future-dated initData
    // (5 minutes of clock skew allowed).
    if (!authDate || ageSeconds > maxAgeSeconds || ageSeconds < -300) return null;
    const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
    const secret = await hmac(enc.encode("WebAppData"), botToken);
    const expected = hex(await hmac(secret, check));
    const given = hash.toLowerCase();
    let diff = expected.length ^ given.length;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ (given.charCodeAt(i) || 0);
    if (diff !== 0) return null;
    const user = JSON.parse(params.get("user") ?? "null");
    return user && typeof user.id === "number" && !user.is_bot ? user : null;
  } catch { return null; }
}

export const telegramEmail = (telegramId: number) => `tg${telegramId}@telegram.ceyo.si`;

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

/** Idempotent: returns the linked identity, creating auth user + profile +
 *  primary bot + channel identity on first Telegram contact. */
export async function ensureTelegramAccount(db: Db, tg: TelegramUser) {
  const externalId = String(tg.id);
  const { data: existing } = await db.from("channel_identities").select("*").eq("platform", "telegram").eq("external_user_id", externalId).maybeSingle();
  if (existing) return { identity: existing, created: false };

  const email = telegramEmail(tg.id);
  const name = [tg.first_name, tg.last_name].filter(Boolean).join(" ") || tg.username || "صديقي";
  let userId: string | null = null;
  const created = await db.auth.admin.createUser({
    email, email_confirm: true,
    user_metadata: { telegram_id: tg.id, telegram_username: tg.username ?? null, display_name: name },
    app_metadata: { provider: "telegram", telegram_id: tg.id },
  });
  if (created.data?.user) userId = created.data.user.id;
  else {
    // Auth user may exist without an identity (partial earlier run): find
    // by email, paging past the first 1000 users instead of giving up.
    for (let page = 1; page <= 50 && !userId; page++) {
      const { data: list } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      const users = (list?.users ?? []) as { id: string; email?: string }[];
      userId = users.find((u) => u.email === email)?.id ?? null;
      if (users.length < 1000) break;
    }
  }
  if (!userId) throw new Error("Telegram account creation failed");

  const { data: bots } = await db.from("bots").select("id").eq("owner_id", userId).limit(1);
  let botId = bots?.[0]?.id as string | undefined;
  if (!botId) {
    const bot = await db.from("bots").insert({ owner_id: userId, name: "Ceyo", instructions: "", look: {} }).select("id").single();
    if (bot.error) throw new Error("Telegram bot creation failed");
    botId = bot.data.id;
  }
  await db.from("profiles").upsert({
    id: userId, display_name: name, username: tg.username ?? null,
    language: tg.language_code?.startsWith("ar") ? "ar" : "en",
    onboarding_completed: true, primary_bot_id: botId,
  }, { onConflict: "id" });
  const identity = await db.from("channel_identities")
    .insert({ platform: "telegram", external_user_id: externalId, user_id: userId, bot_id: botId })
    .select("*").single();
  if (!identity.error) {
    // Server-truth signup: the account+profile+identity now exist.
    // (Web OTP signup has no server hook in this repo; it stays on the
    // client trackOnce until a Supabase auth webhook is configured.)
    const { trackServerFunnelOnce } = await import("@/lib/observability/server.server");
    const { OBS_EVENTS } = await import("@/lib/observability/events");
    void trackServerFunnelOnce(OBS_EVENTS.signupCompleted, userId, { channel: "telegram" });
  }
  if (identity.error) {
    const { data: raced } = await db.from("channel_identities").select("*").eq("platform", "telegram").eq("external_user_id", externalId).maybeSingle();
    if (raced) return { identity: raced, created: false };
    throw new Error("Telegram identity creation failed");
  }
  return { identity: identity.data, created: true };
}
