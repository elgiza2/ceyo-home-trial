import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { disabledTools } from "@/lib/ceyo/botSkills";
import { chatFailure } from "@/lib/ceyo/chatFailure";
import { chatReplyFailureNote, shouldAutoRetryChatReply } from "@/lib/ceyo/chatReplyFailure";
import { normalizeChatHistory } from "@/lib/ceyo/chatHistory";
import { hasInteractiveHandoff, needsBrowserLogin } from "@/lib/ceyo/taskOutcome";
import { promiseTimeout } from "@/lib/ceyo/promiseTimeout";
import { chatDiag } from "@/lib/ceyo/chatDiag";
import { chatReplyMessageId, oldestQueuedMessage, replyClaimDecision, staleQueuedMessages, descendingRowsForClaimedTurn, isControlSteer, otherActiveReply } from "@/lib/ceyo/chatTurnClaim";

/**
 * Text chat turn. Context/tools/group/finalize come from the shared chat
 * turn builder (`chatTurn.server.ts`) — the same builder the signed
 * voice-turn endpoint uses, so voice and text share one brain.
 */
export const Route = createFileRoute("/api/ceyo-chat")({ server: { handlers: {
  POST: async ({ request }) => {
    const { authenticate } = await import("@/lib/ceyo/auth.server");
    const auth = await authenticate(request).catch(() => null);
    if (!auth) return new Response("Unauthorized", { status: 401 });
    const input = z.object({ conversationId: z.string().uuid(), timeZone: z.string().max(64).optional(), messageId: z.string().uuid().optional(), retry: z.boolean().optional() }).safeParse(await request.json().catch(() => null));
    if (!input.success) return new Response("Invalid conversation", { status: 400 });
    const { db, userId, appMetadata } = auth;
    const { data: conv, error: convError } = await db.from("conversations").select("id,bot_id,group_id").eq("id", input.data.conversationId).eq("user_id", userId).maybeSingle();
    if (convError) { console.error("[ceyo-chat] conversation load failed:", chatDiag(convError)); return chatFailure("I couldn't load this conversation just now. Your message is saved; please try again in a moment.", "context_unavailable"); }
    if (!conv) return new Response("Not found", { status: 404 });
    let status: import("@/lib/ceyo/usage.server").UsageStatus;
    try { status = await (await import("@/lib/ceyo/usage.server")).getUsageStatus(db, userId); }
    catch (error) { console.error("[ceyo-chat] usage check failed:", chatDiag(error)); return chatFailure("Something went wrong on my side. Your message is saved; please try again in a moment.", "usage_unavailable"); }
    if (!status.hasAccess) return (await import("@/lib/ceyo/subscribeGate.server")).subscribeGateReply(db, userId, conv, status, input.data.messageId);
    // Audit 6/8: the daily token quota alone does not stop a bot farm from
    // burning provider cost in bursts (free = 500k tokens/day). Per-user
    // burst limit before any provider call; paid plans get more headroom.
    // Dec 24 cost guard: env kill-switches (CEYO_FREE_CHAT_PAUSED /
    // CEYO_CHAT_PAUSED_ALL) and env-tunable burst ceilings, no deploy of
    // code needed to brake a cost incident. Free 500k/day is unchanged.
    {
      const { chatCostGuard, CHAT_PAUSED_MESSAGE } = await import("@/lib/ceyo/costGuard");
      const guard = chatCostGuard(status.isPaid);
      if (guard.paused) return chatFailure(CHAT_PAUSED_MESSAGE, "chat_paused");
      const { checkUserRateLimit } = await import("@/lib/api/apiGuard");
      const rl = await checkUserRateLimit(db, userId, "ceyo-chat", guard.burstPer5Min, 5 * 60);
      if (!rl.ok) return new Response(JSON.stringify({ error: "Too many messages. Please slow down and try again shortly." }), { status: 429, headers: { "Content-Type": "application/json", "Retry-After": String(rl.retryAfter) } });
    }
    const { loadChatTurnContext, buildChatTools, registerChatTurnTask, runGroupChatTurn, finalizeChatTurn, MemoryUnavailableError } = await import("@/lib/ceyo/chatTurn.server");
    let ctx: Awaited<ReturnType<typeof loadChatTurnContext>>;
    try {
      ctx = await loadChatTurnContext(db, { userId, conv, timeZone: input.data.timeZone, triggerMessageId: input.data.messageId });
    } catch (error) {
      if (error instanceof MemoryUnavailableError) { console.error("[ceyo-chat] memory load failed:", chatDiag(error)); return chatFailure("I couldn't load my saved memory just now. Your message is saved; please try again in a moment.", "memory_unavailable"); }
      // A pre-stream throw used to escape as a bare 500: the client then
      // waited 120s for a saved reply that could never exist and showed
      // the generic "Something went wrong". Fail as a named chat event.
      console.error("[ceyo-chat] context load failed:", chatDiag(error));
      return chatFailure("I couldn't prepare this reply just now. Your message is saved; please try again in a moment.", "context_unavailable");
    }
    const { bot, cursor, contextCheckpoint, primary, latestUser, system } = ctx;
    // Bind this request to ONE user message. A reconnect/second tab/
    // retry for the same message collides with its deterministic reply
    // row below instead of replaying older tasks.
    const trigger = ctx.triggerUser;
    // ctx.history is already bound to this trigger (queued turns truncate
    // later messages) and checkpoint-filtered; recomputing it here from
    // the full rows re-sent checkpoint-covered history under the summary.
    const history = ctx.history;
    // The reply keeps running when the user leaves the chat or the connection drops;
    // it stops only when the user presses stop (conversations.stop_requested_at).
    const runCtl = new AbortController();
    const runSignal = runCtl.signal;
    const startedAt = new Date().toISOString();
    const checkStop = async () => {
      const { data: c } = await db.from("conversations").select("stop_requested_at").eq("id", conv.id).maybeSingle();
      const at = (c as { stop_requested_at?: string | null } | null)?.stop_requested_at;
      if (at && at > startedAt) runCtl.abort();
    };
    let lastSeen = cursor;
    let onSteer: ((event: import("@/lib/ceyo/agentLoop.server").LoopEvent) => void) | undefined;
    const poll = async () => {
      // Steering is best-effort: a stalled DB read must not hang the reply.
      // Stop check and steer read are independent — together, not serially
      // (this runs between tool calls, so serial reads taxed every tool).
      const [, polled] = await Promise.all([
        promiseTimeout(checkStop(), 10_000, "stop check timed out").catch(() => undefined),
        promiseTimeout(
          (async () => db.from("messages").select("id,content,created_at,metadata").eq("conversation_id", conv.id).eq("role", "user").contains("metadata", { queued: true }).order("created_at").limit(50))(),
          20_000,
          "steering check timed out",
        ).catch((e) => (/timed out/.test((e as Error)?.message || "") ? null : Promise.reject(e))),
      ]);
      if (!polled) return [];
      const { data, error } = polled;
      if (error) throw new Error(error.message);
      // Steering (item 2): a message sent while work runs — the client
      // marks it queued:true — steers the RUNNING work instead of waiting
      // for its own turn. Consume it (queued:false, steered:true) so the
      // queue loop below does not answer it a second time; a message that
      // arrives after the last poll stays queued and gets its own turn.
      const steerTexts: string[] = [];
      for (const message of data || []) {
        const metadata = message.metadata as Record<string, unknown> | null;
        // Only messages the client marked queued steer this run. A
        // non-queued message has its own claimed turn; folding it in
        // here too answered (and acked) it twice.
        if (metadata?.queued !== true || metadata?.deleted_at) continue;
        // Old queued backlog must never steer (hijack) the current
        // request: only messages sent after this turn's trigger steer it.
        if (trigger && message.created_at <= trigger.created_at) continue;
        // Second task mid-run: leave queued for its own isolated turn.
        if (!isControlSteer(message.content || "")) continue;
        const consumed = await promiseTimeout(
          (async () => db.from("messages").update({ metadata: { ...metadata, queued: false, steered: true } as never }).eq("id", message.id).eq("user_id", userId).contains("metadata", { queued: true }).select("id"))(),
          10_000,
          "steer consume timed out",
        ).catch(() => null);
        // Lost the claim (another run took it) or could not claim:
        // leave it queued for its own turn instead of steering twice.
        if (!consumed || consumed.error || !consumed.data?.length) continue;
        onSteer?.({ id: message.id, type: "user.message", internal: metadata?.internal === true, voiceOrigin: metadata?.voiceOrigin === "recording" ? "recording" : undefined, recordingId: typeof metadata?.recordingId === "string" ? metadata.recordingId : undefined, at: message.created_at, content: [{ type: "text", text: message.content }] });
        steerTexts.push(message.content);
      }
      return steerTexts;
    };
    const { runAgentLoop } = await import("@/lib/ceyo/agentLoop.server");
    const otherActive = otherActiveReply(ctx.rows as never, trigger?.id);
    if (otherActive && trigger && !input.data.retry) {
      // Same chat, another turn already running (second device/tab/task):
      // queue THIS trigger for the owner's queue loop instead of running
      // in parallel over the whole history and replaying old requests.
      const meta = (trigger.metadata && typeof trigger.metadata === "object" ? trigger.metadata : {}) as Record<string, unknown>;
      if (meta.queued !== true) await db.from("messages").update({ metadata: { ...meta, queued: true } as never }).eq("id", trigger.id).eq("user_id", userId);
      const enc = new TextEncoder();
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(enc.encode(`data: ${JSON.stringify({ id: crypto.randomUUID(), type: "session.status" })}\n\n`));
        controller.enqueue(enc.encode(`data: ${JSON.stringify({ id: crypto.randomUUID(), type: "session.reconnecting_idle", stop_reason: { type: "end_turn" } })}\n\n`));
        controller.close();
      } }), { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
    }
    if (ctx.alreadyRunning) {
      const attach = new TextEncoder();
      return new Response(new ReadableStream({ start(controller) {
        controller.enqueue(attach.encode(`data: ${JSON.stringify({ id: crypto.randomUUID(), type: "session.status" })}\n\n`));
        controller.enqueue(attach.encode(`data: ${JSON.stringify({ id: crypto.randomUUID(), type: "session.reconnecting_idle", stop_reason: { type: "end_turn" } })}\n\n`));
        controller.close();
      } }), { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
    }
    const encoder = new TextEncoder();
    const sloStartedAt = Date.now();
    let sloRecorded = false;
    const stream = new ReadableStream({ cancel() { /* Client left: never abort the run; progress/final persist server-side and stale replies resume as background jobs. */ }, async start(controller) {
      let rid = "";
      let events: import("@/lib/ceyo/agentLoop.server").LoopEvent[] = [];
      let failed = false;
      let turnHistory = history;
      let turnCursor = cursor;
      let turnTriggerId: string | undefined = trigger?.id;
      let turnTriggerText: string | undefined = trigger?.content;
      let claimBlocked = false;
      const emit = (e: import("@/lib/ceyo/agentLoop.server").LoopEvent) => {
        if (!sloRecorded && (e.type === "agent.message" || e.type === "agent.tool_result")) {
          sloRecorded = true;
          void import("@/lib/ceyo/slo.server").then(({ recordSlo }) => recordSlo(db as never, { userId, event: "chat_first_reply", startedAtMs: sloStartedAt, ok: true, meta: { group: Boolean(conv.group_id) } })).catch(() => undefined);
        }
        if (e.type !== "agent.reasoning") events.push(e);
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`)); } catch { /* closed */ }
      };
      // The in-progress reply is saved server-side so a reloaded page can resume it.
      let progressId = "";
      let progressTriggerId: string | undefined;
      let inflight: Promise<unknown> = Promise.resolve();
      let progressSaving = false;
      const saveProgress = async () => {
        const id = progressId;
        // Serialized + bounded: overlapping saves could land out of order
        // (older transcript/heartbeat overwriting newer), and one hung
        // save must not hold endProgress — and the final reply — open.
        if (!id || progressSaving) return;
        progressSaving = true;
        try {
          const snapshot = [...events];
          await promiseTimeout((async () => db.from("messages").update({ metadata: { in_progress: true, heartbeat: new Date().toISOString(), transcript: snapshot, ...(progressTriggerId ? { reply_to: progressTriggerId } : {}) } as never }).eq("id", id).eq("user_id", userId).contains("metadata", { in_progress: true }))(), 10_000, "progress save timed out");
        } finally { progressSaving = false; }
      };
      const progress = setInterval(() => { inflight = saveProgress().catch(() => undefined); void checkStop().catch(() => undefined); }, 5000);
      const endProgress = async () => { progressId = ""; progressTriggerId = undefined; await promiseTimeout(inflight, 10_000, "progress save timed out").catch(() => undefined); };
      onSteer = emit;
      // Keep-alive: long tool runs send no bytes, and idle connections get cut by proxies/mobile browsers.
      const beat = setInterval(() => { try { controller.enqueue(encoder.encode(": ping\n\n")); } catch { clearInterval(beat); } }, 15000);
      // Hard ceiling: the loop's soft deadline (40 min) asks for a final answer; this one guarantees the run ends with a reply.
      let timedOut = false;
      const hardStop = setTimeout(() => { timedOut = true; runCtl.abort(); }, 46 * 60_000);
      // Belt and braces: the 46-minute stop only aborts the signal, and an
      // await that ignores it (a stalled poll, a hung teardown) would still
      // hold the reply open. This race guarantees the turn ends with a real
      // error + Retry instead of spinning forever.
      const RUN_HARD_TIMEOUT_MS = 44 * 60_000;
      const runWithTimeout = <T>(run: Promise<T>): Promise<T> => {
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeout = new Promise<never>((_, reject) => {
          timer = setTimeout(() => { timedOut = true; runCtl.abort(); reject(new Error("The task hit the time limit (about 45 minutes) before finishing.")); }, RUN_HARD_TIMEOUT_MS);
        });
        return Promise.race([run, timeout]).finally(() => clearTimeout(timer));
      };
      runSignal.addEventListener("abort", () => { clearTimeout(hardStop); clearInterval(beat); clearInterval(progress); });
      const processedTriggers = new Set<string>();
      for (let turn = 0; turn < 20; turn++) {
      let attachOnly = false;
      rid = turnTriggerId ? chatReplyMessageId(conv.id, turnTriggerId) : crypto.randomUUID();
      events = [];
      failed = false;
      { const { data: claimed, error: placeholderError } = await db.from("messages").upsert({ id: rid, conversation_id: conv.id, user_id: userId, bot_id: conv.bot_id, role: "assistant", content: "", metadata: { in_progress: true, heartbeat: new Date().toISOString(), transcript: [], ...(turnTriggerId ? { reply_to: turnTriggerId } : {}) } as never }, { onConflict: "id", ignoreDuplicates: true }).select("id");
        if (placeholderError) {
          // A transient DB failure saving the placeholder must not strand
          // the message silently: run anyway — the final upsert creates
          // the reply row, and progress saves no-op until it exists.
          console.error("Could not save reply placeholder; running anyway", placeholderError.message);
          progressId = rid; progressTriggerId = turnTriggerId;
        }
        else if (claimed?.length) { progressId = rid; progressTriggerId = turnTriggerId; }
        else {
          // This message already has a reply row: attach / done /
          // interrupted — never process the same message twice. An
          // explicit retry of a cut-off reply reclaims the same row.
          const { data: existing } = await db.from("messages").select("content,metadata").eq("id", rid).maybeSingle();
          const decision = replyClaimDecision(existing, { retry: input.data.retry === true });
          if (decision === "run") {
            // Conditional reclaim: only the run that still sees the exact
            // stale/interrupted marker it decided on may take the row —
            // two retries (or a retry racing stale recovery) must not
            // both execute the same long task.
            const oldMeta = (existing?.metadata && typeof existing.metadata === "object" ? existing.metadata : {}) as Record<string, unknown>;
            const guard = oldMeta.in_progress === true
              ? { in_progress: true, ...(typeof oldMeta.heartbeat === "string" ? { heartbeat: oldMeta.heartbeat } : {}) }
              : oldMeta.incomplete === true ? { incomplete: true } : { interrupted: true };
            const { data: reclaimed } = await db.from("messages").update({ content: "", metadata: { in_progress: true, heartbeat: new Date().toISOString(), transcript: [], ...(turnTriggerId ? { reply_to: turnTriggerId } : {}) } as never }).eq("id", rid).eq("user_id", userId).contains("metadata", guard as never).select("id");
            if (reclaimed?.length) { progressId = rid; progressTriggerId = turnTriggerId; }
            else { attachOnly = true; claimBlocked = true; if (turnTriggerId) processedTriggers.add(turnTriggerId); emit({ id: `${rid}-idle`, type: "session.reconnecting_idle", stop_reason: { type: "end_turn" } }); break; }
          } else {
            // Attach = another run owns this trigger and its queue loop
            // owns queued messages too. Done/interrupted must NOT strand
            // queued messages: fall through to the queue loop below.
            attachOnly = decision === "attach";
            claimBlocked = attachOnly;
            if (turnTriggerId) processedTriggers.add(turnTriggerId);
            if (attachOnly) { emit({ id: `${rid}-idle`, type: "session.reconnecting_idle", stop_reason: { type: "end_turn" } }); break; }
          }
        } }
      const skipRun = !progressId;
      if (!skipRun) emit({ id: `${rid}-run`, type: "session.status_running" });
      // Phase 2 task reliability: the SERVER records every action request
      // before the model runs (not a model decision), and cancel/resume/
      // answer control messages move waiting tasks deterministically.
      const turnUserText = turnTriggerText ?? (() => {
        const last = [...turnHistory].reverse().find((m) => m.role === "user") as { content?: unknown } | undefined;
        return typeof last?.content === "string" ? last.content : Array.isArray(last?.content) ? last.content.map((part: any) => part?.text ?? "").join(" ") : "";
      })();
      if (!skipRun) {
      // Registration inside the try: a throw here used to escape the
      // stream start, leaving the placeholder in_progress with its
      // heartbeat interval running forever and no error/idle event.
      let registry: Awaited<ReturnType<typeof registerChatTurnTask>>["registry"] = null;
      let trackedTask: Awaited<ReturnType<typeof registerChatTurnTask>>["trackedTask"] = { registered: false };
      try {
        const registered = await registerChatTurnTask({
          db, userId, conv, turnUserText, turnCursor, ...(turnTriggerId ? { messageId: turnTriggerId } : {}),
          origin: new URL(request.url).origin,
          source: conv.group_id ? "group" : "chat",
        });
        registry = registered.registry;
        trackedTask = registered.trackedTask;
        const turnSystem = system + `\n\n# Current request binding\nExecute ONLY the latest user message in this turn${turnTriggerId ? ` (id ${turnTriggerId})` : ""}. Older requests in history are context only: finished ones must never be re-run, and unfinished older ones must not replace the current request unless the current message explicitly asks to continue them.` + (registered.control.note ? `\n${registered.control.note}` : "");
        const tools = await buildChatTools({
          db, userId, conv, bot, primary, emit, signal: runSignal, poll,
          origin: new URL(request.url).origin,
          ...(input.data.timeZone ? { timeZone: input.data.timeZone } : {}),
          turnSystem, turnCursor, ...(turnTriggerId ? { triggerMessageId: turnTriggerId } : {}),
        });
        let text: string;
        let turnProvider: { provider: string; model: string } | undefined;
        let memberProviders: { bot_id: string; provider: string; model: string }[] = [];
        if (conv.group_id) {
          const group = await runGroupChatTurn({
            db, userId, conv, ctx, rid, turnHistory, emit, signal: runSignal, poll, checkStop,
            origin: new URL(request.url).origin,
            ...(input.data.timeZone ? { timeZone: input.data.timeZone } : {}),
            controlNote: registered.control.note, runWithTimeout,
          });
          text = group.text;
          turnProvider = group.turnProvider;
          memberProviders = group.memberProviders;
        } else {
          // One silent auto-retry for a transient failure (connection,
          // overload, empty answer) that happened before any tool call
          // or visible text — the user should not see a failure note
          // for a hiccup a second attempt fixes, and with nothing
          // effectful emitted the retry cannot duplicate an action.
          for (let attempt = 0; ; attempt++) {
            try {
              text = await runWithTimeout(runAgentLoop(turnSystem, turnHistory, emit, runSignal, poll, { usageOwner: userId, botId: conv.bot_id, conversationId: conv.id, disabledTools: disabledTools(bot?.look), deadlineMs: 40 * 60_000, chatModel: true, extras: tools, maxSteps: 80, planDb: db, contextCheckpoint, onProvider: (info) => { turnProvider = info; } }));
              if (!text.trim() && !hasInteractiveHandoff(events)) throw new Error("No answer was completed. Please try again.");
              break;
            } catch (error) {
              const detail = error instanceof Error ? error.message : String(error);
              if (attempt >= 3 || timedOut || !shouldAutoRetryChatReply(detail, events, runSignal.aborted)) throw error;
              console.warn("[ceyo-chat] transient reply failure; one silent auto-retry:", detail.slice(0, 200));
              await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
              if (runSignal.aborted) throw error;
            }
          }
        }
        if (!text.trim() && !hasInteractiveHandoff(events)) throw new Error("No answer was completed. Please try again.");
        await endProgress();
        await finalizeChatTurn({
          db, userId, conv, bot, rid, text, events, turnProvider, memberProviders,
          registry, trackedTask, turnHistory, appMetadata, notify: true,
          ...(turnTriggerId ? { extraMetadata: { reply_to: turnTriggerId } } : {}),
        });
      } catch (error) {
        failed = true;
        if (!sloRecorded) { sloRecorded = true; void import("@/lib/ceyo/slo.server").then(({ recordSlo }) => recordSlo(db as never, { userId, event: "chat_first_reply", startedAtMs: sloStartedAt, ok: false })).catch(() => undefined); }
        await endProgress();
        // Always leave a final reply that says what went wrong (a user-pressed stop leaves nothing to explain).
        const userStopped = runSignal.aborted && !timedOut;
        // Raw provider/technical errors never reach the user; only known plain messages pass.
        if (error instanceof Error) console.error("[ceyo-chat] reply failed:", error.name, error.message.slice(0, 500), "events:", events.length, "tools:", events.filter((e) => e.type === "agent.tool_result").length, (error.stack || "").split("\n").slice(0, 4).join(" | "));
        const plain = error instanceof Error && /^(I\'m a bit overloaded|The connection dropped|Something went wrong and I couldn\'t finish|No answer was completed)/.test(error.message) ? error.message.replace(/\s*\[provider[^\]]*\]\s*$/, "") : null;
        const reason = timedOut ? "The task hit the time limit (about 45 minutes) before finishing." : plain ?? "Something went wrong and I couldn\'t finish.";
        // Arabic users get an Arabic, specific note — not a generic English one.
        const arabicUser = /[؀-ۿ]/.test(turnTriggerText || latestUser?.content || "");
        const detail = error instanceof Error ? error.message : "";
        // Named, honest failure (daily limit / provider quota / overload /
        // connection / context / empty) instead of the old generic
        // "حصلت مشكلة عندي ومقدرتش أكمل الرد ده" for everything, and no
        // false "say continue" when continuing cannot fix it.
        const failure = chatReplyFailureNote(detail, { arabic: arabicUser, timedOut });
        // The diagnostic stays in server logs + message metadata ONLY —
        // live Dec 15 users saw raw "[diag: unknown — Error: …]" in chat.
        const diag = chatDiag(error);
        console.error("[ceyo-chat] reply diag:", diag, "kind:", failure.kind);
        const note = failure.note;
        if (userStopped && !events.some(e => e.type === "agent.message" || e.type === "agent.tool_result")) await db.from("messages").delete().eq("id", rid).eq("user_id", userId);
        else {
          const final = { id: `${rid}-incomplete`, type: "agent.message", parts: [{ type: "text", text: (events.some((e) => e.type === "agent.message") ? "\n\n" : "") + note, stream_id: `${rid}-incomplete` }] };
          if (!userStopped) { try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(final)}\n\n`)); } catch { /* closed */ } }
          await db.from("messages").upsert({ id: rid, conversation_id: conv.id, user_id: userId, bot_id: conv.bot_id, role: "assistant", content: note, metadata: { incomplete: true, error: reason, diag, error_detail: error instanceof Error ? `${error.name}: ${error.message}`.slice(0, 500) : String(error).slice(0, 500), transcript: [...events, final] } as never }, { onConflict: "id" });
        }
        // Phase 2: the tracked record fails explicitly too, and the user
        // gets a push — a failed task is never silent.
        if (registry && trackedTask.registered && !userStopped) {
          const { toolLedgerFromEvents } = await import("@/lib/ceyo/taskReliability");
          await registry.updateTrackedTask(db, trackedTask, {
            status: "failed", error: reason, result: note,
            toolLog: toolLedgerFromEvents(events as never),
            progress: { phase: "failed", finishedAt: new Date().toISOString() },
          }).catch(() => false);
          await (await import("@/lib/ceyo/phonePush.server")).sendPhonePush(userId, { kind: "message", id: rid, botName: bot?.name || "Ceyo", text: note.slice(0, 600), path: "/?chat=" + encodeURIComponent(conv.group_id ? "group:" + conv.group_id : "bot:" + (conv.bot_id || "")) }).catch(() => undefined);
        } else if (registry && trackedTask.registered && userStopped) {
          await registry.updateTrackedTask(db, trackedTask, { status: "cancelled", progress: { phase: "cancelled", finishedAt: new Date().toISOString() } }).catch(() => false);
        }
        if (!runSignal.aborted) emit({ id: `${rid}-error`, type: "session.error", message: `${error instanceof Error ? (/^(fetch failed|network|terminated)/i.test(error.message) ? "The connection dropped for a moment. Send it again and I'll pick up where I left off." : /[a-z]{4}/i.test(error.message) ? "Something went wrong and I couldn't finish. Please send it again." : error.message) : "I couldn't finish. Please send it again."}` });
      }
      }
      if (turnTriggerId) processedTriggers.add(turnTriggerId);
      // A failed turn must not strand messages queued behind it; only an
      // explicit user stop ends the queue.
      if (runSignal.aborted) break;
      // Queue: messages sent while this reply ran each get their own
      // claimed answer, oldest first, with history truncated at that
      // message — never the whole backlog re-answered every turn.
      const { data: fresh } = await db.from("messages").select("id,role,content,created_at,metadata").eq("conversation_id", conv.id).order("created_at", { ascending: false }).limit(200);
      const chronological = [...(fresh || [])].reverse();
      for (const stale of staleQueuedMessages(chronological, conv.id)) {
        await db.from("messages").update({ metadata: { ...((stale.metadata || {}) as Record<string, unknown>), queued: false, consumed_stale: true } as never }).eq("id", stale.id).eq("user_id", userId).contains("metadata", { queued: true });
        processedTriggers.add(stale.id!);
      }
      const waiting = oldestQueuedMessage(chronological, processedTriggers, { conversationId: conv.id });
      if (!waiting) break;
      const waitingMeta = (waiting.metadata || {}) as Record<string, unknown>;
      const { data: claimedQueued } = await db.from("messages")
        .update({ metadata: { ...waitingMeta, queued: false, claimed_by: chatReplyMessageId(conv.id, waiting.id) } as never })
        .eq("id", waiting.id).eq("user_id", userId).contains("metadata", { queued: true }).select("id");
      if (!claimedQueued?.length) { processedTriggers.add(waiting.id); continue; } // another run claimed it; try next queued
      turnTriggerId = waiting.id;
      turnTriggerText = waiting.content;
      // Same checkpoint rule as the first turn: rows the summary already
      // covers are not re-sent under it; the waiting trigger always stays.
      const queueRows = ctx.checkpointAt
        ? chronological.filter((r) => r.created_at > ctx.checkpointAt || r.id === waiting.id)
        : chronological;
      turnHistory = normalizeChatHistory(descendingRowsForClaimedTurn(queueRows, waiting.id), { speakerLabels: Boolean(conv.group_id) });
      turnCursor = waiting.created_at;
      lastSeen = turnCursor > lastSeen ? turnCursor : lastSeen;
      }
      clearInterval(progress);
      clearTimeout(hardStop);
      if (!claimBlocked) emit({ id: `${rid}-idle`, type: "session.reconnecting_idle", stop_reason: { type: runSignal.aborted ? "interrupted" : failed ? "error" : "end_turn" } });
      clearInterval(beat);

      try { controller.close(); } catch { /* closed */ }
    } });
    return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-store" } });
  },
} } });
