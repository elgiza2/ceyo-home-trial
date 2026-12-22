import { poolSecret } from "@/lib/keys/secrets.server";
import { pairingHash } from "./security";
import { parseKeikiPayload, unlinkedText, verifyKeikiSignature, welcomeText, type KeikiInbound } from "./whatsapp";
import { chunkText } from "./telegramBot";

import type { SupabaseClient } from "@supabase/supabase-js";
// whatsapp_links is new (docs/sql/20261213-whatsapp-keiki.sql); generated
// types do not know it yet, so go through the untyped client surface.
const wa = (db: Db) => (db as unknown as SupabaseClient).from("whatsapp_links");
type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
type Link = { id: string; phone: string; user_id: string | null; bot_id: string | null; conversation_id: string | null; status: string };

const env = (n: string) => process.env[n]?.trim() || "";

/** Send via the turn-scoped Keiki API when this turn carries one (primary,
 *  documented external-harness path); otherwise via the configured Keiki
 *  API base + key (defensive fallback, verify shape in dashboard). */
export const KEIKI_AGENT_ID = "9f166b2a-cf4f-4921-a167-6027bc793f7d";
export async function sendWhatsApp(inbound: Pick<KeikiInbound, "phone" | "turnUrl"> & { conversationId?: string | null }, turnToken: string | null, text: string, idempotencyKey: string) {
  for (const [i, chunk] of chunkText(text, 3500).entries()) {
    const key = `${idempotencyKey}:${i}`.slice(0, 128);
    // Documented path first: turn-scoped reply with the dispatch token.
    if (inbound.turnUrl && turnToken) {
      const res = await fetch(`${inbound.turnUrl.replace(/\/$/, "")}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${turnToken}` },
        body: JSON.stringify({ text: chunk, idempotencyKey: key }),
        signal: AbortSignal.timeout(30_000),
      });
      console.warn("[keiki] turn send status", res.status);
      if (res.ok) continue;
      throw new Error(`Keiki turn send failed ${res.status}`);
    }
    const keikiKey = await poolSecret("KEIKI_API_KEY");
    if (!keikiKey) throw new Error("Keiki send not configured");
    const base = (env("KEIKI_API_BASE") || "https://api.onkeiki.com/v1").replace(/\/$/, "");
    const agentId = env("KEIKI_AGENT_ID") || KEIKI_AGENT_ID;
    const res = await fetch(`${base}/agents/${agentId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${keikiKey}` },
      body: JSON.stringify({ conversationId: inbound.conversationId || inbound.phone, text: chunk }),
      signal: AbortSignal.timeout(30_000),
    });
    console.warn("[keiki] api send status", res.status);
    if (!res.ok) throw new Error(`Keiki send failed ${res.status}`);
  }
}

async function completeTurn(inbound: Pick<KeikiInbound, "turnUrl">, turnToken: string | null, status: "completed" | "failed", error?: string) {
  if (!inbound.turnUrl || !turnToken) { console.warn("[keiki] complete skipped", inbound.turnUrl ? "no-token" : "no-turn-url"); return; }
  const res = await fetch(`${inbound.turnUrl.replace(/\/$/, "")}/complete`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${turnToken}` },
    body: JSON.stringify({ status, ...(error ? { error } : {}) }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  console.warn("[keiki] complete status", res?.status ?? "network-error");
}

async function loadLink(db: Db, phone: string): Promise<Link | null> {
  const { data, error } = await wa(db).select("*").eq("phone", phone).eq("status", "linked").maybeSingle();
  if (error) throw new Error("Connection unavailable");
  return data as Link | null;
}

/** Unlinked sender: mint a fresh single-use code (hashed at rest, 15 min),
 *  replacing any pending one for this phone, and reply with the link. */
async function replyWithLink(db: Db, inbound: KeikiInbound, turnToken: string | null) {
  const code = crypto.randomUUID().replaceAll("-", "") + crypto.randomUUID().replaceAll("-", "");
  await wa(db).delete().eq("phone", inbound.phone).eq("status", "pending");
  const ins = await wa(db).insert({
    phone: inbound.phone, status: "pending", code_hash: await pairingHash(`whatsapp:${code}`),
    expires_at: new Date(Date.now() + 15 * 60_000).toISOString(),
  });
  if (ins.error) { console.warn("[keiki] link insert failed"); throw new Error("Connection unavailable"); }
  console.warn("[keiki] link row created");
  await sendWhatsApp(inbound, turnToken, unlinkedText(code), `wa-link:${inbound.messageId}`)
    .catch((e) => console.warn("[keiki] link reply failed", e instanceof Error ? e.message : "unknown"));
}

/** Authenticated confirmation from /link/whatsapp: binds the pending phone
 *  to the signed-in user and their primary bot. Single-use + expiry checked
 *  in the UPDATE itself so a replayed code cannot relink. */
export async function confirmWhatsAppLink(userId: string, code: string) {
  if (!/^[a-f0-9]{64}$/i.test(code)) throw new Error("Link expired or unavailable");
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data: profile } = await db.from("profiles").select("primary_bot_id").eq("id", userId).maybeSingle();
  let botId = profile?.primary_bot_id as string | null;
  if (!botId) {
    const { data: bot } = await db.from("bots").select("id").eq("owner_id", userId).order("created_at").limit(1).maybeSingle();
    botId = bot?.id ?? null;
  }
  if (!botId) throw new Error("Create your main bot first, then open the link again");
  const { data, error } = await wa(db)
    .update({ user_id: userId, bot_id: botId, status: "linked", code_hash: null, expires_at: null, linked_at: new Date().toISOString() })
    .eq("code_hash", await pairingHash(`whatsapp:${code.toLowerCase()}`))
    .eq("status", "pending").gt("expires_at", new Date().toISOString())
    .select("id,phone").maybeSingle();
  if (error || !data) throw new Error("Link expired or unavailable");
  const { data: bot } = await db.from("bots").select("name").eq("id", botId).maybeSingle();
  // Best-effort welcome on WhatsApp (needs KEIKI_API_KEY outside a turn).
  await sendWhatsApp({ phone: data.phone, turnUrl: null }, null, welcomeText(bot?.name), `wa-welcome:${data.id}`).catch(() => undefined);
  return { ok: true, phone: data.phone as string };
}

export async function handleKeikiWebhook(request: Request) {
  const raw = await request.text();
  if (raw.length > 200_000) return new Response("Payload too large", { status: 413 });
  const secret = (await poolSecret("KEIKI_WEBHOOK_SECRET").catch(() => null)) || "";
  // Fail closed, like the X/Dodo webhooks: without the secret anyone could
  // forge an inbound message for any linked phone number.
  if (!secret) return new Response("Channel unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  const ok = await verifyKeikiSignature(raw, request.headers.get("X-Keiki-Signature") ?? request.headers.get("Keiki-Signature"), secret);
  console.warn("[keiki] signature", ok ? "ok" : "rejected");
  if (!ok) return new Response("Unauthorized", { status: 401 });
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return new Response("Invalid payload", { status: 400 }); }
  const turnToken = request.headers.get("Keiki-Turn-Token");
  const inbound = parseKeikiPayload(body);
  console.warn("[keiki] parsed", inbound ? "message" : "ignored", "turnToken", turnToken ? "present" : "absent");
  if (!inbound) {
    // Never leave a dispatched turn Running: settle it even if unparseable.
    const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
    const keiki = (b.keiki && typeof b.keiki === "object" ? b.keiki : {}) as Record<string, unknown>;
    const turnUrl = typeof keiki.turnUrl === "string" ? keiki.turnUrl : typeof b.turnUrl === "string" ? b.turnUrl : null;
    await completeTurn({ turnUrl }, turnToken, "completed");
    return Response.json({ ok: true, ignored: true });
  }
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  try {
    const link = await loadLink(db, inbound.phone);
    const cmd = inbound.text.trim().toLowerCase();
    if (!link?.user_id || !link.bot_id) {
      await replyWithLink(db, inbound, turnToken);
      await completeTurn(inbound, turnToken, "completed");
      return Response.json({ ok: true, linked: false });
    }
    if (cmd === "/unlink") {
      await wa(db).delete().eq("id", link.id).eq("user_id", link.user_id);
      await sendWhatsApp(inbound, turnToken, "اتلغى الربط 👋 تقدر تربط تاني في أي وقت بأنك تبعتلي رسالة هنا.", `wa-unlink:${inbound.messageId}`);
      await completeTurn(inbound, turnToken, "completed");
      return Response.json({ ok: true });
    }
    if (cmd === "/new") {
      await wa(db).update({ conversation_id: null }).eq("id", link.id).eq("user_id", link.user_id);
      await sendWhatsApp(inbound, turnToken, "بدأنا محادثة جديدة ✨ كلمني.", `wa-new:${inbound.messageId}`);
      await completeTurn(inbound, turnToken, "completed");
      return Response.json({ ok: true });
    }
    // Receipt claim before model work: provider retries never duplicate.
    const eventId = inbound.turnId ?? inbound.messageId;
    const prior = await db.from("channel_deliveries").select("status").eq("platform", "whatsapp").eq("event_id", eventId).maybeSingle();
    if (prior.error) return new Response("Receipt unavailable", { status: 503 });
    if (prior.data) { await completeTurn(inbound, turnToken, "completed"); return Response.json({ ok: true, duplicate: true }); }
    const claim = await db.from("channel_deliveries").insert({ platform: "whatsapp", event_id: eventId }).select("id").single();
    if (claim.error) return new Response("Conversation busy", { status: 503 });
    try {
      const { agentReply } = await import("./agentReply.server");
      const reply = await agentReply(db, { id: link.id, user_id: link.user_id, bot_id: link.bot_id, conversation_id: link.conversation_id }, inbound.text, claim.data.id, "whatsapp");
      await db.from("channel_deliveries").update({ status: "sending" }).eq("id", claim.data.id);
      await sendWhatsApp(inbound, turnToken, reply, `wa-reply:${eventId}`);
      await db.from("channel_deliveries").update({ status: "completed" }).eq("id", claim.data.id);
      await completeTurn(inbound, turnToken, "completed");
    } catch (e) {
      await db.from("channel_deliveries").update({ status: "needs_review" }).eq("id", claim.data.id);
      await sendWhatsApp(inbound, turnToken, "حصلت مشكلة ومقدرتش أكمل الرد. رسالتك محفوظة في التطبيق؛ جرّب تبعتلي تاني.", `wa-error:${eventId}`).catch(() => undefined);
      await completeTurn(inbound, turnToken, "failed", e instanceof Error ? e.message : "Reply failed");
    }
    return Response.json({ ok: true, linked: true });
  } catch {
    await completeTurn(inbound, turnToken, "failed", "Channel unavailable");
    return new Response("Channel unavailable", { status: 503 });
  }
}
