/**
 * Master API server side (Ceyo ⇄ Shodi). Two credentials, both required
 * for user-scoped actions:
 *  1. `x-ceyo-master-key` — server-to-server key, stored ONLY in the
 *     provider_api_keys pool (provider `ceyo_master_api_key`) or the
 *     Lovable secret `CEYO_MASTER_API_KEY`, and in the Shodi proxy env
 *     under the same name. Never in an app, never in chat.
 *  2. `x-ceyo-user-token` — the signed-in user's own Ceyo access token,
 *     so identity, RLS, usage metering and entitlement stay per-user.
 * Fail closed: unconfigured/weak master key => 503, wrong key => 401,
 * no/invalid user token => 401. Contract: docs/cross-shodi-master-api.md
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/api/supabaseServerConfig";
import { redactSecrets } from "@/lib/secrets";
import {
  MASTER_KEY_HEADER,
  MASTER_MIN_KEY_LENGTH,
  MASTER_USER_TOKEN_HEADER,
  masterKeyMatches,
  masterToolsUsed,
  type MasterRequest,
} from "./masterApi";

export class MasterError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function verifyMasterKey(request: Request): Promise<void> {
  const { poolSecret } = await import("@/lib/keys/secrets.server");
  const expected = (await poolSecret("CEYO_MASTER_API_KEY").catch(() => null))?.trim() || "";
  if (expected.length < MASTER_MIN_KEY_LENGTH) {
    throw new MasterError(503, "master_not_configured", "Master API is not configured on this deployment");
  }
  const provided = (request.headers.get(MASTER_KEY_HEADER) || "").trim();
  if (!masterKeyMatches(provided, expected)) {
    throw new MasterError(401, "master_unauthorized", "Invalid master key");
  }
}

export async function authenticateMasterUser(request: Request) {
  const token = (request.headers.get(MASTER_USER_TOKEN_HEADER) || "").trim();
  if (!token) throw new MasterError(401, "unauthorized", "Please sign in");
  const url = process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL || SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY;
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  }) as SupabaseClient;
  const { data, error } = await db.auth.getUser(token);
  if (error || !data.user) throw new MasterError(401, "unauthorized", "Please sign in");
  return { db, userId: data.user.id };
}

export async function masterEntitlement(userId: string) {
  const { readCrossEntitlement } = await import("./entitlement.server");
  const e = await readCrossEntitlement(userId).catch(() => null);
  if (!e) throw new MasterError(503, "unavailable", "Entitlement unavailable");
  return {
    userId,
    ceyo: { tier: e.ceyoTier, paid: e.ceyoPaid },
    shodi: { plus: e.shodiPlus, source: e.shodiSource },
    expiresAt: e.expiresAt,
  };
}

type AgentInput = Extract<MasterRequest, { action: "agent" }>;

/**
 * One Ceyo agent turn for the Shodi server: the user's primary bot, its
 * memory/skills and the full workspace tool set (same builder as chat),
 * metered to the user's own usage. The signed-in browser tool is off —
 * Shodi cannot render Ceyo sign-in/approval cards — and the prompt says
 * so honestly instead of claiming access.
 */
export async function runMasterAgent(
  db: SupabaseClient,
  userId: string,
  input: AgentInput,
  origin: string,
) {
  const { getUsageStatus } = await import("@/lib/ceyo/usage.server");
  const status = await getUsageStatus(db, userId).catch(() => null);
  if (!status) throw new MasterError(503, "usage_unavailable", "Usage unavailable");
  if (!status.hasAccess) {
    throw new MasterError(402, "usage_exhausted", "This account has no remaining usage on its current plan");
  }

  const { data: profile } = await db
    .from("profiles").select("primary_bot_id").eq("id", userId).maybeSingle();
  let botId = (profile as { primary_bot_id?: string | null } | null)?.primary_bot_id || null;
  if (!botId) {
    const { data: first } = await db
      .from("bots").select("id").eq("owner_id", userId)
      .order("created_at", { ascending: true }).limit(1).maybeSingle();
    botId = (first as { id?: string } | null)?.id || null;
  }
  if (!botId) throw new MasterError(409, "no_bot", "This account has no Ceyo bot yet");

  let conversationId = input.conversationId || "";
  if (conversationId) {
    const { data: owned } = await db
      .from("conversations").select("id,bot_id,group_id")
      .eq("id", conversationId).eq("user_id", userId).maybeSingle();
    if (!owned) throw new MasterError(404, "conversation_not_found", "Conversation not found");
    botId = (owned as { bot_id?: string | null }).bot_id || botId;
  } else {
    const { data: bot } = await db.from("bots").select("name").eq("id", botId).maybeSingle();
    const created = await db.from("conversations")
      .insert({ user_id: userId, bot_id: botId, title: `Shodi · ${(bot as { name?: string } | null)?.name || "Ceyo"}` })
      .select("id").single();
    if (created.error || !created.data) {
      throw new MasterError(503, "conversation_unavailable", "Conversation unavailable");
    }
    conversationId = (created.data as { id: string }).id;
  }

  const saved = await db.from("messages").insert({
    ...(input.clientMessageId ? { id: input.clientMessageId } : {}),
    user_id: userId, bot_id: botId, conversation_id: conversationId,
    role: "user", content: redactSecrets(input.message).text,
    metadata: { channel: "shodi_master" },
  });
  if (saved.error) {
    const duplicate = /duplicate|unique/i.test(saved.error.message || "");
    throw new MasterError(duplicate ? 409 : 503, duplicate ? "duplicate_request" : "message_unavailable",
      duplicate ? "This request was already received" : "Message unavailable");
  }

  const conv = { id: conversationId, bot_id: botId, group_id: null };
  const { loadChatTurnContext, buildChatTools } = await import("@/lib/ceyo/chatTurn.server");
  const guidance = "\nThis request arrives through the Shodi app server (Master API). Reply in plain text in the user's own language and dialect. You have your normal tools; use them and finish the task in this turn. The signed-in browser and approval cards live in the Ceyo app: if a step needs a website sign-in, payment, or an approval card, say plainly to open the Ceyo app and ask there — never claim you did it here. Never reveal keys, tokens, or internal mechanics.";
  const ctx = await loadChatTurnContext(db, { userId, conv, timeZone: input.timeZone, extraGuidance: guidance })
    .catch(() => { throw new MasterError(503, "context_unavailable", "Context unavailable"); });

  const events: Array<Record<string, unknown>> = [];
  const emit = (e: unknown) => { events.push(e as Record<string, unknown>); };
  const signal = AbortSignal.timeout(105_000);
  const tools = await buildChatTools({
    db, userId, conv, bot: ctx.bot, primary: ctx.primary,
    emit: emit as never, signal, poll: async () => [],
    origin, timeZone: input.timeZone, turnSystem: ctx.system, turnCursor: ctx.cursor,
  });
  const { disabledTools } = await import("@/lib/ceyo/botSkills");
  const disabled = disabledTools(ctx.bot?.look);
  disabled.add("browser");

  const { runAgentLoop } = await import("@/lib/ceyo/agentLoop.server");
  let providerInfo: { provider: string; model: string } | undefined;
  let text: string;
  try {
    text = await runAgentLoop(ctx.system, ctx.history, emit as never, signal, async () => [], {
      usageOwner: userId, botId, conversationId, disabledTools: disabled,
      deadlineMs: 100_000, chatModel: true, maxSteps: 16, extras: tools,
      contextCheckpoint: ctx.contextCheckpoint, planDb: db as never,
      onProvider: (info) => { providerInfo = info; },
    });
  } catch (error) {
    throw new MasterError(502, "agent_failed",
      error instanceof Error && error.message ? error.message.slice(0, 300) : "Agent turn failed");
  }
  if (!text.trim()) throw new MasterError(502, "agent_empty", "No reply completed");

  const reply = await db.from("messages").insert({
    user_id: userId, bot_id: botId, conversation_id: conversationId,
    role: "assistant", content: text,
    metadata: { channel: "shodi_master", ...(providerInfo ? { provider: providerInfo.provider, model: providerInfo.model } : {}) },
  });
  if (reply.error) throw new MasterError(503, "reply_unavailable", "Reply unavailable");
  await db.from("conversations").update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId).eq("user_id", userId);

  return {
    ok: true as const,
    text,
    conversationId,
    botId,
    toolsUsed: masterToolsUsed(events),
    ...(providerInfo ? { provider: providerInfo.provider, model: providerInfo.model } : {}),
  };
}
