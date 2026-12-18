import type { SupabaseClient } from "@supabase/supabase-js";
import type { UsageStatus } from "./usage.server";
import { subscribeGatePrompt, subscribeGateFallback } from "./subscribeGate";
import { subscribeGateMessageId } from "./chatTurnClaim";

const idleStream = (id: string): Response => {
  const events = [{ id: `${id}-idle`, type: "session.status_idle", stop_reason: { type: "end_turn" } }];
  return new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
};

/**
 * Account has no access (or hit today's token cap): the model reads the
 * account status and replies kindly, with no tools and no charge.
 *
 * One gate answer per blocked user message, ever: the reply id is
 * deterministic from (conversation, trigger message), so a reconnect,
 * second tab or client retry collides with the saved answer instead of
 * posting another daily-limit reply — and queued flags up to the
 * trigger are consumed so the backlog is never replayed later.
 */
export async function subscribeGateReply(db: SupabaseClient, userId: string, conv: { id: string; bot_id: string | null }, status: UsageStatus, triggerMessageId?: string): Promise<Response> {
  const { data: rows } = await db.from("messages").select("id,role,content,created_at,metadata").eq("conversation_id", conv.id).order("created_at", { ascending: false }).limit(50);
  const all = (rows || []) as Array<{ id: string; role: string; content: string; created_at: string; metadata: unknown }>;
  const trigger = (triggerMessageId ? all.find((m) => m.id === triggerMessageId && m.role === "user") : undefined)
    || all.find((m) => m.role === "user");
  const id = trigger ? subscribeGateMessageId(conv.id, trigger.id) : crypto.randomUUID();
  if (trigger) {
    const { data: existing } = await db.from("messages").select("id").eq("id", id).maybeSingle();
    if (existing) return idleStream(id); // already answered this blocked message
  }
  const history = all.slice(0, 6).reverse().filter((m) => m.role === "user" || m.role === "assistant").map((m) => ({ role: m.role as "user" | "assistant", content: String(m.content || "").slice(0, 2000) }));
  const lastUser = trigger?.content || [...history].reverse().find((m) => m.role === "user")?.content || "";
  let text = "";
  try {
    const { generateCerebrasChatCompletion } = await import("./cerebrasCompletion.server");
    const out = await generateCerebrasChatCompletion([{ role: "system", content: subscribeGatePrompt(status) }, ...history], AbortSignal.timeout(20000));
    text = (out.choices?.[0]?.message?.content || "").trim();
  } catch { /* fallback below */ }
  if (!text) text = subscribeGateFallback(lastUser, status);
  const { data: inserted } = await db.from("messages").upsert(
    { id, conversation_id: conv.id, user_id: userId, bot_id: conv.bot_id, role: "assistant", content: text, metadata: { subscribeGate: true, ...(trigger ? { reply_to: trigger.id } : {}) } as never },
    { onConflict: "id", ignoreDuplicates: true },
  ).select("id");
  if (trigger && !inserted?.length) return idleStream(id); // a parallel request won the claim
  // Consume the queued backlog this answer covers: those messages were
  // blocked by the same gate and must not be replayed as fresh turns.
  if (trigger) {
    for (const m of all) {
      const metadata = m.metadata && typeof m.metadata === "object" ? (m.metadata as Record<string, unknown>) : null;
      if (m.role === "user" && m.created_at <= trigger.created_at && metadata?.queued === true) {
        await db.from("messages").update({ metadata: { ...metadata, queued: false, gate_answered_by: id } as never }).eq("id", m.id).eq("user_id", userId);
      }
    }
  }
  await db.from("conversations").update({ updated_at: new Date().toISOString() }).eq("id", conv.id);
  const events = [
    { id: `${id}-run`, type: "session.status_running" },
    { id, type: "agent.message", parts: [{ type: "text", text, stream_id: id }] },
    { id: `${id}-idle`, type: "session.status_idle", stop_reason: { type: "end_turn" } },
  ];
  return new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
}
