/**
 * Master API server side (Ceyo ⇄ Shodi). Two credentials, both required
 * for user-scoped actions:
 *  1. `x-ceyo-master-key` — server-to-server key, stored ONLY in
 *     Supabase: Ceyo `provider_api_keys` provider `ceyo_master_api_key`
 *     (read pool-first via poolSecret("CEYO_MASTER_API_KEY"); env is
 *     fallback only, no Lovable secret required), and the same value in
 *     Shodi (Apps 1) `waneesa_provider_api_keys` provider
 *     `ceyo_master_api_key`. Never in an app, never in chat. Distinct
 *     from the `ceyo_live_…` API user key (hash in Ceyo `ceyo_api_keys`;
 *     raw value only in Shodi `waneesa_provider_api_keys` provider
 *     `ceyo`; the Apps 1 plaintext `ceyo_api_keys` table is wrong /
 *     noncanonical and must not be used).
 *  2. `x-ceyo-user-token` — the signed-in user's own Ceyo access token,
 *     so identity, RLS, usage metering and entitlement stay per-user.
 * Fail closed: unconfigured/weak master key => 503, wrong key => 401,
 * no/invalid user token => 401. Contract: docs/cross-shodi-master-api.md
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/api/supabaseServerConfig";
import { mfaChallengeRequired } from "@/lib/api/mfaGate";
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
  if (error || !data.user || mfaChallengeRequired(data.user, token))
    throw new MasterError(401, "unauthorized", "Please sign in");
  return { db, userId: data.user.id };
}

const INTERNAL_KEY_NAME = "Shodi internal";
// Owner accounts, in order. CEYO_OWNER_USER_ID / CEYO_OWNER_EMAIL env
// (server bootstrap config, not a secret) wins when set.
const OWNER_EMAILS = [
  "mrelgizas@gmail.com",
  "elgizaoffical@gmail.com",
  "support@megsyai.com",
  "elgizanewio@gmail.com",
  "hello@ceyo.si",
  "support@ceyo.si",
];

async function resolveOwnerCandidates(db: any): Promise<string[]> {
  const out: string[] = [];
  const add = (id: any) => { if (id && !out.includes(id)) out.push(id as string); };
  const envId = (process.env.CEYO_OWNER_USER_ID || "").trim();
  if (envId) add(envId);
  // Reuse the account of an existing internal key when one exists, so
  // rotation never drifts to a different account.
  const { data: existing } = await db
    .from("ceyo_api_keys").select("user_id")
    .eq("name", INTERNAL_KEY_NAME).is("revoked_at", null)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  add(existing?.user_id);
  const wanted = [
    (process.env.CEYO_OWNER_EMAIL || "").trim().toLowerCase(),
    ...OWNER_EMAILS,
  ].filter(Boolean);
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      console.error("[cross/master] owner listUsers failed", error.status || "", error.code || "");
      break;
    }
    if (!data?.users?.length) break;
    for (const email of wanted) {
      const hit = data.users.find(
        (u: any) => String(u.email || "").toLowerCase() === email,
      );
      add(hit?.id);
    }
    if (data.users.length < 200) break;
  }
  // Last resort: the account that already owns a Ceyo API key (the
  // owner's console account) — same account the internal key belongs
  // to, never a random user with no key.
  const { data: anyKey } = await db
    .from("ceyo_api_keys").select("user_id")
    .is("revoked_at", null)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  add(anyKey?.user_id);
  if (!out.length) throw new MasterError(503, "owner_not_found", "Owner account not found");
  return out;
}

/**
 * Mint Shodi's internal ceyo_live key (Hamza, Dec 18 2026: make an
 * internal key from Ceyo's own database instead of registering through
 * api.ceyo.si sign-in). Master-key authenticated by the route; no user
 * token. Only the SHA-256 hash is stored here (ceyo_api_keys, owner's
 * account); the raw value is returned once to the Shodi server, which
 * stores it in Apps 1 waneesa_provider_api_keys provider="ceyo".
 * Previous internal keys older than 5 minutes are revoked, so a race
 * between two Shodi instances cannot revoke the key the other just
 * stored; the next rotation cleans the rest up.
 */
export async function provisionInternalApiKey() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { hashKey, newApiKey } = await import("@/lib/ceyo/apiSite/catalog");
  const db = supabaseAdmin as any;
  const candidates = await resolveOwnerCandidates(db);
  const raw = newApiKey();
  const keyHash = await hashKey(raw);
  // Live diagnosis Dec 18 2026: insert failed (internal_key_unavailable)
  // for the first resolved owner. Try every owner candidate (an auth
  // user without a profile row can FK-fail while the console account
  // works) and insert shapes (plan/name defaults vary by migration).
  let inserted: any = null;
  let lastCode = "";
  outer: for (const userId of candidates) {
    const shapes = [
      { user_id: userId, key_hash: keyHash, name: INTERNAL_KEY_NAME },
      { user_id: userId, key_hash: keyHash, name: INTERNAL_KEY_NAME, plan: "free" },
      { user_id: userId, key_hash: keyHash },
    ];
    for (const shape of shapes) {
      const res = await db.from("ceyo_api_keys").insert(shape).select("id").single();
      if (!res.error && res.data?.id) { inserted = res.data; break outer; }
      lastCode = String(res.error?.code || "unknown").replace(/[^a-z0-9_]/gi, "").slice(0, 32);
      console.error("[cross/master] internal key insert failed", lastCode);
    }
  }
  if (!inserted?.id) {
    throw new MasterError(503, `internal_key_unavailable_${lastCode || "unknown"}`, "Internal key could not be created");
  }
  const cutoff = new Date(Date.now() - 5 * 60_000).toISOString();
  await db.from("ceyo_api_keys")
    .update({ revoked_at: new Date().toISOString() })
    .eq("name", INTERNAL_KEY_NAME).is("revoked_at", null)
    .neq("id", inserted.id).lt("created_at", cutoff)
    .then(() => {}, () => {});
  return { ok: true as const, apiKey: raw, name: INTERNAL_KEY_NAME };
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
