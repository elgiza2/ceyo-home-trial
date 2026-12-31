import { createFileRoute } from "@tanstack/react-router";

/** Telegram Mini App auto-registration.
 *  Verifies initData HMAC with the bot token, creates the account on first
 *  open, and returns a one-time token_hash the client exchanges for a session.
 *  No hostname gate: telegram.ceyo.si redirects to t.me, so the Mini App
 *  loads from another Ceyo host — the signed, fresh initData (only issued
 *  inside Telegram) is the credential, not the Host header. */
export const Route = createFileRoute("/api/public/channels/telegram-auth")({ server: { handlers: {
  POST: async ({ request }) => {
    const body = await request.json().catch(() => null);
    const initData = typeof body?.initData === "string" ? body.initData : "";
    if (!initData || initData.length > 8192) return Response.json({ error: "no_init_data" }, { status: 400 });
    const { telegramBotToken } = await import("@/lib/channels/credentials.server");
    const token = await telegramBotToken().catch(() => null);
    if (!token) return Response.json({ error: "channel_unavailable" }, { status: 503 });
    const { verifyInitData, ensureTelegramAccount, telegramEmail } = await import("@/lib/channels/telegramAccount.server");
    const tgUser = await verifyInitData(initData, token);
    if (!tgUser) return Response.json({ error: "invalid_init_data" }, { status: 401 });
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    try {
      await ensureTelegramAccount(db, tgUser);
    } catch {
      return Response.json({ error: "account_unavailable" }, { status: 503 });
    }
    const email = telegramEmail(tgUser.id);
    const link = await db.auth.admin.generateLink({ type: "magiclink", email });
    const tokenHash = link.data?.properties?.hashed_token;
    if (link.error || !tokenHash) return Response.json({ error: "session_unavailable" }, { status: 503 });
    return Response.json({ token_hash: tokenHash, email }, { headers: { "Cache-Control": "no-store" } });
  },
} } });
