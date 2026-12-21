/**
 * One user message = one processed turn (Dec 19 live replay fix).
 *
 * Every reply, quota-gate answer, tracked task and background job is
 * bound to the user message that triggered it through a deterministic
 * id. A reconnect, a second tab, a client retry or a queue-loop pass
 * therefore collides with the SAME row instead of replaying older
 * tasks and re-acking them. Pure helpers only — the claim writes live
 * in the callers (ceyo-chat route, subscribeGate, task registry).
 */
import { taskUpdateMessageId } from "./taskReliability";

/** Assistant reply row id for the turn answering `triggerMessageId`. */
export const chatReplyMessageId = (conversationId: string, triggerMessageId: string): string =>
  taskUpdateMessageId(conversationId, "chat-reply", triggerMessageId);

/** Quota/subscribe gate answer id: one per blocked user message, ever. */
export const subscribeGateMessageId = (conversationId: string, triggerMessageId: string): string =>
  taskUpdateMessageId(conversationId, "subscribe-gate", triggerMessageId);

/** Tracked-task job id bound to the asking user message. */
export const trackedJobIdForMessage = (conversationId: string, triggerMessageId: string): string =>
  taskUpdateMessageId(conversationId, "tracked-task", triggerMessageId);

/** Background job id for an idempotency key (trigger message + goal). */
export const backgroundJobIdForKey = (idempotencyKey: string): string =>
  taskUpdateMessageId("background-job", "start", idempotencyKey);

export type ClaimRow = {
  id?: string;
  role: string;
  content: string;
  created_at: string;
  metadata?: unknown;
};

const meta = (row: ClaimRow): Record<string, unknown> =>
  row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : {};

/**
 * History for the turn answering `claimedId`: everything up to and
 * including that user message. Later user messages are NOT folded in —
 * each gets its own claimed turn — so a queue pass can never re-answer
 * (or re-ack) the whole backlog in every turn. Assistant rows after
 * the claimed message belong to other turns and are dropped too.
 */
export function rowsForClaimedTurn<T extends ClaimRow>(rows: T[], claimedId: string): T[] {
  const claimed = rows.find((r) => r.id === claimedId);
  if (!claimed) return rows;
  return rows.filter((r) => r.created_at < claimed.created_at || r.id === claimedId);
}

/**
 * Same truncation in the DESCENDING order normalizeChatHistory expects
 * (it reverses rows into chronological history). Passing chronological
 * rows there reversed the whole conversation: the model saw the oldest
 * request last and re-ran every request from the start (Dec 19 live).
 */
export function descendingRowsForClaimedTurn<T extends ClaimRow>(rows: T[], claimedId: string): T[] {
  return [...rowsForClaimedTurn(rows, claimedId)].sort((a,b)=>b.created_at.localeCompare(a.created_at) || String(b.id||"").localeCompare(String(a.id||"")));
}

/** Only explicit control words steer a running turn. A second task sent
 * mid-run is NOT folded into the first: it stays queued and gets its own
 * isolated claimed turn, so neither task hijacks or replays the other. */
export function isControlSteer(text: string): boolean {
  const t = text.trim().toLowerCase();
  if (!/^(stop|pause|cancel|wait|hold on|never ?mind|وقف|اوقف|أوقف|الغي|إلغاء|استنى|استني|اصبر|خلاص وقف)(\b|\s|!|\.|،|$)/.test(t)) return false;
  // "stop the old task, open WhatsApp" is cancel + NEW task: it gets its
  // own turn, never folded into the old run as steering.
  const rest = t.replace(/^(stop|pause|cancel|wait|hold on|never ?mind|وقف|اوقف|أوقف|الغي|إلغاء|استنى|استني|اصبر|خلاص وقف)\s*(المهمة|المهمه|الشغل|القديمة|القديمه|the task|it|that)?\s*[,،]?\s*/,"");
  return !/(افتح|اعمل|ابعت|هات|شوف|open|make|send|search|ابحث)/.test(rest);
}

/** Fresh in-progress reply owned by a DIFFERENT trigger in same chat. */
export function otherActiveReply<T extends ClaimRow>(rows: T[], triggerId: string|undefined, now=Date.now()): T|undefined {
  return rows.find(r=>{ if(r.role!=='assistant'||meta(r).in_progress!==true||meta(r).reply_to===triggerId) return false; const age=now-Date.parse(String(meta(r).heartbeat||0)); return age<45_000 && age>-60_000; });
}

/** Oldest still-queued user message after `cursor` (FIFO, one per turn). */
export function nextQueuedMessage<T extends ClaimRow>(rows: T[], cursor: string): T | undefined {
  return rows
    .filter((r) => r.role === "user" && r.created_at > cursor && meta(r).queued === true && !meta(r).deleted_at)
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || String(a.id||"").localeCompare(String(b.id||"")))[0];
}

/**
 * Oldest still-queued user message regardless of cursor. The cursor is
 * the newest row at context load, so a message sent while the bot was
 * working can already be BEHIND it (saved before the server loaded, or
 * after a failed turn) — a cursor-gated queue then never sees it and
 * the chat sits "working" forever. Queued flag is the source of truth.
 */
/** User ids that already have an assistant reply bound to them. */
export function answeredUserIds(rows: ClaimRow[], conversationId?: string): Set<string> {
  const ids = new Set<string>();
  for (const r of rows) {
    if (r.role !== "assistant") continue;
    const replyTo = meta(r).reply_to;
    if (typeof replyTo === "string") ids.add(replyTo);
  }
  if (conversationId) for (const r of rows) {
    if (r.role === "user" && r.id && rows.some((a) => a.id === chatReplyMessageId(conversationId, r.id!))) ids.add(r.id);
  }
  return ids;
}

export function oldestQueuedMessage<T extends ClaimRow>(rows: T[], excludeIds: ReadonlySet<string> = new Set(), opts: { after?: string; conversationId?: string } = {}): T | undefined {
  const answered = answeredUserIds(rows, opts.conversationId);
  return rows
    .filter((r) => r.role === "user" && r.id && !excludeIds.has(r.id) && !answered.has(r.id) && meta(r).queued === true && !meta(r).deleted_at && (!opts.after || r.created_at > opts.after))
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || String(a.id||"").localeCompare(String(b.id||"")))[0];
}

/** Queued rows that are already answered: stale flags, never re-run. */
export function staleQueuedMessages<T extends ClaimRow>(rows: T[], conversationId?: string): T[] {
  const answered = answeredUserIds(rows, conversationId);
  return rows.filter((r) => r.role === "user" && r.id && answered.has(r.id) && meta(r).queued === true);
}

export type ReplyClaimDecision = "run" | "attach" | "done" | "interrupted";

/**
 * What a POST for an already-claimed trigger may do:
 * - no reply row yet            -> run (this request owns the turn)
 * - reply still in progress     -> attach (never a second run)
 * - reply finished              -> done (already answered; no replay)
 * - reply cut off / incomplete  -> run only on an explicit retry,
 *                                  otherwise report interrupted once
 */
export function replyClaimDecision(
  existing: { content?: string | null; metadata?: unknown } | null | undefined,
  opts: { retry?: boolean; now?: number } = {},
): ReplyClaimDecision {
  if (!existing) return "run";
  const m = existing.metadata && typeof existing.metadata === "object"
    ? (existing.metadata as Record<string, unknown>)
    : {};
  if (m.in_progress === true) {
    const heartbeat = Date.parse(String(m.heartbeat || 0));
    const age = (opts.now ?? Date.now()) - heartbeat;
    if (Number.isFinite(heartbeat) && age < 45_000 && age > -60_000) return "attach";
    return opts.retry ? "run" : "interrupted";
  }
  if (m.incomplete === true || m.interrupted === true) return opts.retry ? "run" : "interrupted";
  return "done";
}
