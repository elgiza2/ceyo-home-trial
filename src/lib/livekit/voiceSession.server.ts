/**
 * Shared voice-session core for the web call endpoint (/api/livekit-call)
 * and the clean internal Native API (/api/native/voice-session).
 *
 * One implementation owns: Supabase bearer auth, the voice kill switch,
 * usage gate, server-verified bot/conversation/group resolution, voice
 * resolution from the bot's stored settings, the one-live-call-per-user
 * check, and minting the short-lived LiveKit join token whose agent
 * dispatch carries identity only (persona/voice are never client-supplied;
 * each spoken turn runs through the signed /api/voice-turn endpoint).
 * Routes only translate this typed result into their wire shape.
 */

import { deriveCallTurnKey } from "./voiceTurnSign";

export type VoiceSessionErrorCode =
  | "unauthorized"
  | "invalid_request"
  | "voice_paused"
  | "livekit_not_configured"
  | "usage_exhausted"
  | "usage_unavailable"
  | "bot_unavailable"
  | "conversation_not_found"
  | "group_not_found"
  | "group_mismatch"
  | "bot_not_in_conversation"
  | "bot_not_in_group"
  | "group_empty"
  | "primary_bot_missing"
  | "already_in_call"
  | "session_not_owned"
  | "could_not_open_chat";

export type VoiceSessionFailure = {
  ok: false;
  status: number;
  code: VoiceSessionErrorCode;
  message: string;
};

export type VoiceSessionBot = {
  id: string;
  name: string;
  /** Server-known look only: colour name + optional image. Shape/hex are
   *  device-local on web, so native renders its own avatar from colour. */
  avatar: { color: string; imageUrl: string | null };
};

export type VoiceSessionStarted = {
  ok: true;
  /** Call/session id (also the dispatch callId). */
  sessionId: string;
  room: string;
  token: string;
  livekitUrl: string;
  /** Join-token expiry, ISO 8601 UTC. */
  expiresAt: string;
  maxSeconds: number;
  conversationId: string;
  groupId: string | null;
  groupName?: string;
  members: { botId: string; name: string }[];
  bot: VoiceSessionBot;
  language: string;
  voiceId: string;
};

export type StartVoiceSessionInput = {
  botId?: string;
  conversationId?: string | null;
  groupId?: string | null;
  reason?: string;
  languageHint?: string;
  /** Legacy web native flag: force the primary bot even if botId was sent.
   *  The Native API leaves this off — an explicit botId wins, and the
   *  primary bot is only the fallback when no botId is given. */
  forcePrimaryBot?: boolean;
  /** Voice Control only: caller-chosen session id so the server can
   *  record the call BEFORE the token is minted (single-use uuid,
   *  validated below). Ordinary calls leave this unset. */
  sessionId?: string;
  /** Voice Control only: server-validated plan preferences. The caller
   *  (lib/voiceControl/session.server.ts) has already checked the plan,
   *  voice/model allowlists and set the per-call session cap. */
  voiceControl?: {
    voiceId: string;
    ttsModel: string;
    model: string;
    speed: number;
    maxSeconds: number;
    plan: string;
  };
};

const BOT_COLORS = new Set(["aurora", "ocean", "ember", "mint", "sun", "rose", "mono"]);
const isUuid = (v?: string | null) =>
  !!v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

function fail(status: number, code: VoiceSessionErrorCode, message: string): VoiceSessionFailure {
  return { ok: false, status, code, message };
}

function botAvatar(look: unknown): VoiceSessionBot["avatar"] {
  const o = (look && typeof look === "object" ? look : {}) as Record<string, unknown>;
  const color = typeof o.color === "string" && BOT_COLORS.has(o.color) ? o.color : "aurora";
  const raw = [o.avatarUrl, o.avatar, o.imageUrl].find(
    (v): v is string => typeof v === "string" && /^(https:\/\/|data:image\/)/.test(v) && v.length <= 400_000,
  );
  return { color, imageUrl: raw ?? null };
}

export async function startVoiceSession(
  request: Request,
  input: StartVoiceSessionInput,
): Promise<VoiceSessionStarted | VoiceSessionFailure> {
  const sloStartedAt = Date.now();
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return fail(401, "unauthorized", "Please sign in");
  const { db, userId } = auth;
  // Phase 7 kill switch (default ON): voice can be paused server-side during
  // an incident without touching chat. Honest plain error, no token minted.
  const { featureEnabled } = await import("@/lib/ceyo/featureFlags.server");
  if (!featureEnabled("voice"))
    return fail(503, "voice_paused", "Voice calls are paused right now. Chat still works — please type instead.");

  const b = {
    botId: input.botId || undefined,
    conversationId: input.conversationId ?? null,
    groupId: input.groupId ?? null,
    reason: input.reason ?? "",
    languageHint: input.languageHint ?? "",
  };
  if (b.botId && !isUuid(b.botId)) return fail(404, "bot_unavailable", "Bot unavailable");
  if (b.groupId && !isUuid(b.groupId)) return fail(404, "group_not_found", "Group not found");
  if (b.conversationId && !isUuid(b.conversationId)) b.conversationId = null;

  const { checkUsageAvailable, usageFailure } = await import("@/lib/ceyo/usage.server");
  const { callLanguage } = await import("@/lib/calls/callLanguage.server");
  const { requireLivekitCredentialsAsync, LIVEKIT_NOT_CONFIGURED } = await import("./credentials.server");
  // Usage gate, call language and credentials in parallel (fast call start).
  const [usage, language, creds] = await Promise.all([
    checkUsageAvailable(db, userId).then(() => null, (error) => error),
    callLanguage(db, userId, b.languageHint),
    requireLivekitCredentialsAsync().catch(() => null),
  ]);
  // Voice Control calls are gated by their own paid subscription
  // (checked before this call), not by the Ceyo chat-usage allowance —
  // a voice-control-only subscriber must not be blocked by chat usage.
  if (usage && !input.voiceControl) {
    // Reuse the shared usage failure body/status so web and native agree.
    const res = usageFailure(usage);
    const body = (await res.clone().json().catch(() => ({}))) as { error?: string; code?: string };
    return fail(
      res.status,
      body.code === "balance_exhausted" ? "usage_exhausted" : "usage_unavailable",
      body.error || "Could not check usage. Please try again later.",
    );
  }
  if (!creds) return fail(503, "livekit_not_configured", LIVEKIT_NOT_CONFIGURED);
  // Concurrency check runs in parallel with bot/conversation resolution
  // below instead of serializing after every query (it only needs creds +
  // userId). Bounded + fail-open inside countActiveCallRooms.
  const activeRoomsPromise = import("./token.server")
    .then(({ countActiveCallRooms }) => countActiveCallRooms(creds, userId))
    .catch(() => null);

  // Resolve the conversation + bot from verified ownership.
  let conv: { id: string; bot_id: string | null; group_id: string | null } | null = null;
  let botId = b.botId || "";
  if (b.conversationId) {
    const { data } = await db.from("conversations").select("id,bot_id,group_id")
      .eq("id", b.conversationId).eq("user_id", userId).maybeSingle();
    if (!data) return fail(404, "conversation_not_found", "Conversation not found");
    conv = data;
    if (b.groupId && conv.group_id !== b.groupId) return fail(403, "group_mismatch", "Group mismatch");
    if (botId && conv.bot_id && botId !== conv.bot_id && !conv.group_id)
      return fail(403, "bot_not_in_conversation", "Bot does not belong to this conversation");
    botId = botId || conv.bot_id || "";
  }
  // Phase 5 group call: dispatch carries the group identity and every
  // member's own voice. The coordinator (a real member; legacy ghost
  // coordinators fall back to the first member) opens the call.
  const groupId = conv?.group_id || b.groupId || null;
  let groupMembers: { id: string; name: string; look: unknown }[] = [];
  let groupName = "";
  if (groupId) {
    const { data: grp } = await db.from("bot_groups").select("name,coordinator_id,bot_group_members(bot_id,position)")
      .eq("id", groupId).eq("owner_id", userId).maybeSingle();
    if (!grp) return fail(404, "group_not_found", "Group not found");
    groupName = grp.name;
    const ids = ((grp.bot_group_members || []) as { bot_id: string; position: number }[])
      .sort((a, b2) => a.position - b2.position).map((m) => m.bot_id);
    const { data: bots } = ids.length
      ? await db.from("bots").select("id,name,look").in("id", ids).eq("owner_id", userId)
      : { data: [] };
    groupMembers = ids.map((id) => (bots || []).find((x: { id: string }) => x.id === id)).filter(Boolean) as typeof groupMembers;
    if (!groupMembers.length) return fail(409, "group_empty", "This group has no members yet");
    const coordinator = groupMembers.find((m) => m.id === grp.coordinator_id) || groupMembers[0];
    if (botId && !groupMembers.some((m) => m.id === botId) && botId !== grp.coordinator_id)
      return fail(403, "bot_not_in_group", "Bot is not in this group");
    botId = groupMembers.some((m) => m.id === botId) ? botId : coordinator.id;
    if (!conv) {
      const { data: latest } = await db.from("conversations").select("id,bot_id,group_id")
        .eq("group_id", groupId).eq("user_id", userId)
        .order("updated_at", { ascending: false }).limit(1).maybeSingle();
      if (latest) conv = latest;
      else {
        const id = crypto.randomUUID();
        const { error } = await db.from("conversations").insert({ id, user_id: userId, bot_id: coordinator.id, group_id: groupId, title: `${groupName} · Call` });
        if (error) return fail(500, "could_not_open_chat", "Could not open chat");
        conv = { id, bot_id: coordinator.id, group_id: groupId };
      }
    }
  }
  if (!botId || (input.forcePrimaryBot && !groupId)) {
    const { data: profile } = await db.from("profiles").select("primary_bot_id").eq("id", userId).maybeSingle();
    if (!profile?.primary_bot_id) return fail(409, "primary_bot_missing", "Set up your primary bot in Ceyo first");
    botId = profile.primary_bot_id;
  }
  const { data: bot } = await db.from("bots").select("id,name,look")
    .eq("id", botId).eq("owner_id", userId).maybeSingle();
  if (!bot) return fail(404, "bot_unavailable", "Bot unavailable");
  if (!conv) {
    // Continue the bot's existing chat when there is one; else open it now
    // so the call transcript has a home from the first word.
    const { data: latest } = await db.from("conversations").select("id,bot_id,group_id")
      .eq("bot_id", botId).eq("user_id", userId).is("group_id", null)
      .order("updated_at", { ascending: false }).limit(1).maybeSingle();
    if (latest) conv = latest;
    else {
      const id = crypto.randomUUID();
      const { error } = await db.from("conversations").insert({ id, user_id: userId, bot_id: botId, title: `${bot.name} · Call` });
      if (error) return fail(500, "could_not_open_chat", "Could not open chat");
      conv = { id, bot_id: botId, group_id: null };
    }
  }

  // One live call per user (checked against LiveKit rooms; a failed check
  // is logged and does not block calls forever).
  const { mintLivekitCallToken, callRoomName } = await import("./token.server");
  const { MAX_CALL_SECONDS, MAX_CONCURRENT_CALLS_PER_USER, CALL_TOKEN_TTL_SECONDS } = await import("./session");
  const active = await activeRoomsPromise;
  if (active === null) console.warn("[voice-session] concurrency check unavailable; allowing call");
  else if (active >= MAX_CONCURRENT_CALLS_PER_USER)
    return fail(409, "already_in_call", "You're already in a call");

  // Voice from the bot's own stored settings + the call language: stored
  // voice honoured only for its own language, else the native default.
  const settings = (bot.look as { voiceSettings?: { voice?: string; autoVoiceId?: string; language?: string } } | null)?.voiceSettings;
  const { resolveCallVoice } = await import("./catalogue");
  const voice = resolveCallVoice({
    language,
    storedVoiceId: settings?.voice && settings.voice !== "Not set" ? settings.voice : settings?.autoVoiceId,
    storedLanguage: settings?.language && settings.language !== "Auto" ? settings.language : language,
  });

  // Voice Control: the validated catalogue voice wins over the bot's stored
  // voice (pipeline TTS path); language follows the chosen voice's language
  // only through the existing call-language resolution above.
  const effectiveVoice = input.voiceControl?.voiceId
    ? { voiceId: input.voiceControl.voiceId, ttsModel: input.voiceControl.ttsModel || voice.ttsModel, language: voice.language }
    : voice;
  const memberVoices = groupMembers.map((m) => {
    const st = (m.look as { voiceSettings?: { voice?: string; autoVoiceId?: string; language?: string } } | null)?.voiceSettings;
    const v = resolveCallVoice({
      language,
      storedVoiceId: st?.voice && st.voice !== "Not set" ? st.voice : st?.autoVoiceId,
      storedLanguage: st?.language && st.language !== "Auto" ? st.language : language,
    });
    return { botId: m.id, name: m.name, voiceId: v.voiceId, ttsModel: v.ttsModel };
  });
  const sessionId = input.sessionId && isUuid(input.sessionId) ? input.sessionId : crypto.randomUUID();
  const callMaxSeconds = input.voiceControl
    ? Math.min(MAX_CALL_SECONDS, Math.max(1, Math.floor(input.voiceControl.maxSeconds)))
    : MAX_CALL_SECONDS;
  const room = callRoomName(userId, sessionId);
  const appOrigin = (process.env.CEYO_APP_ORIGIN || new URL(request.url).origin).replace(/\/$/, "");
  const token = await mintLivekitCallToken(creds, {
    room,
    identity: `user-${userId}`,
    name: bot.name,
    metadata: {
      v: 2,
      userId,
      botId,
      conversationId: conv.id,
      groupId: conv.group_id || "",
      callId: sessionId,
      agentName: bot.name,
      reason: b.reason.slice(0, 2000),
      voiceId: effectiveVoice.voiceId,
      ttsModel: effectiveVoice.ttsModel,
      language: effectiveVoice.language,
      turnUrl: `${appOrigin}/api/voice-turn`,
      turnKey: deriveCallTurnKey(creds.apiSecret, sessionId, userId, conv.id),
      maxSeconds: callMaxSeconds,
      agentPrompt: "",
      members: memberVoices,
      ...(input.voiceControl
        ? { surface: "voice_control", voiceControl: { ...input.voiceControl, maxSeconds: callMaxSeconds } }
        : {}),
    },
  });
  const { recordSlo } = await import("@/lib/ceyo/slo.server");
  recordSlo(db as never, { userId, event: "call_start", startedAtMs: sloStartedAt, ok: true, meta: { group: Boolean(conv.group_id) } });
  return {
    ok: true,
    sessionId,
    room: token.room,
    token: token.token,
    livekitUrl: token.url,
    expiresAt: new Date(Date.now() + CALL_TOKEN_TTL_SECONDS * 1000).toISOString(),
    maxSeconds: callMaxSeconds,
    conversationId: conv.id,
    groupId: conv.group_id,
    groupName: groupName || undefined,
    members: memberVoices.map((m) => ({ botId: m.botId, name: m.name })),
    bot: { id: botId, name: bot.name, avatar: botAvatar(bot.look) },
    language: effectiveVoice.language,
    voiceId: effectiveVoice.voiceId,
  };
}

export type EndVoiceSessionInput = {
  sessionId: string;
  room: string;
  state: "ended" | "failed" | "interrupted";
  durationSeconds?: number;
};

export type VoiceSessionEnded = {
  ok: true;
  sessionId: string;
  state: EndVoiceSessionInput["state"];
  /** True when the LiveKit room was deleted (or already gone). */
  roomClosed: boolean;
};

/**
 * Idempotent hang-up/report: verifies the room is exactly the one minted
 * for this user+session, then deletes it so the agent leaves immediately
 * instead of lingering until the departure timeout. Safe to retry.
 */
export async function endVoiceSession(
  request: Request,
  input: EndVoiceSessionInput,
): Promise<VoiceSessionEnded | VoiceSessionFailure> {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return fail(401, "unauthorized", "Please sign in");
  const { callRoomName, deleteCallRoom } = await import("./token.server");
  if (!isUuid(input.sessionId) || input.room !== callRoomName(auth.userId, input.sessionId))
    return fail(403, "session_not_owned", "This call session does not belong to you");
  const { requireLivekitCredentialsAsync } = await import("./credentials.server");
  const creds = await requireLivekitCredentialsAsync().catch(() => null);
  // No credentials / LiveKit unreachable: the client already hung up, so
  // acknowledge honestly with roomClosed=false rather than failing retry.
  const roomClosed = creds ? await deleteCallRoom(creds, input.room) : false;
  return { ok: true, sessionId: input.sessionId, state: input.state, roomClosed };
}

export type AgentActivityJob = {
  id: string;
  botId: string | null;
  conversationId: string;
  status: string;
  updatedAt: string;
};

export type AgentActivity = {
  ok: true;
  working: boolean;
  /** Queued/running/waiting jobs for the caller, newest first (max 20). */
  jobs: AgentActivityJob[];
  /** Terminal jobs finished in the last 24h (max 10) — for notifications. */
  recent: AgentActivityJob[];
};

const ACTIVE_JOB_STATUSES = ["queued", "running", "waiting_user"];
const TERMINAL_JOB_STATUSES = ["completed", "failed", "cancelled"];

/**
 * Agent-working state for native UI/notifications, read from the existing
 * owner-scoped agent_jobs table. No goal/result text leaves the server.
 */
export async function getAgentActivity(
  request: Request,
): Promise<AgentActivity | VoiceSessionFailure> {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return fail(401, "unauthorized", "Please sign in");
  const { db, userId } = auth;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const cols = "id,bot_id,conversation_id,status,updated_at";
  const [active, recent] = await Promise.all([
    db.from("agent_jobs").select(cols).eq("user_id", userId)
      .in("status", ACTIVE_JOB_STATUSES).order("updated_at", { ascending: false }).limit(20),
    db.from("agent_jobs").select(cols).eq("user_id", userId)
      .in("status", TERMINAL_JOB_STATUSES).gte("updated_at", since)
      .order("updated_at", { ascending: false }).limit(10),
  ]);
  type Row = { id: string; bot_id: string | null; conversation_id: string; status: string; updated_at: string };
  const map = (rows: Row[] | null, allowed: string[]): AgentActivityJob[] =>
    (rows || [])
      .filter((r) => allowed.includes(r.status))
      .map((r) => ({ id: r.id, botId: r.bot_id, conversationId: r.conversation_id, status: r.status, updatedAt: r.updated_at }));
  const jobs = map(active.data as Row[] | null, ACTIVE_JOB_STATUSES);
  return { ok: true, working: jobs.length > 0, jobs, recent: map(recent.data as Row[] | null, TERMINAL_JOB_STATUSES) };
}
