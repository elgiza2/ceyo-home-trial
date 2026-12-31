import { poolSecret } from "@/lib/keys/secrets.server";
export async function channelCredential(name: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("read_channel_credential", { p_name: name });
  if (error) throw new Error("Channel credential storage unavailable");
  return typeof data === "string" && data ? data : null;
}

/** Ceyo Telegram bot (@Ceyoai) token: TELEGRAM_BOT_TOKEN env first, then the
 *  provider_api_keys pool (provider='telegram', active), then Supabase Vault.
 *  Never log or return this to a client. */
export async function telegramBotToken(): Promise<string | null> {
  const envToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (envToken) return envToken;
  const pooledFirst = await poolSecret("TELEGRAM_BOT_TOKEN");
  if (pooledFirst) return pooledFirst;
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("provider_api_keys").select("api_key")
      .eq("provider", "telegram").eq("status", "active")
      .order("last_used_at", { ascending: true, nullsFirst: true }).limit(1).maybeSingle();
    const pooled = typeof data?.api_key === "string" ? data.api_key.trim() : "";
    if (pooled) return pooled;
  } catch { /* fall through to vault */ }
  return channelCredential("CEYO_TELEGRAM_CHANNEL_TOKEN").catch(() => null);
}
