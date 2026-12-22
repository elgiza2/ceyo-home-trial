/** @doc Pure decisions for the live-reply client: which saved row counts as
 *  THIS turn's reply, when a saved-reply watch gives up, and whether a new
 *  start may replace the reply already writing (it may not). */
import { chatReplyMessageId, subscribeGateMessageId } from "@/lib/ceyo/chatTurnClaim";

/** Deterministic assistant row ids the server can save for one trigger:
 *  the normal claimed reply and the subscribe-gate answer. */
export function expectedSavedReplyIds(sessionId: string, triggerMessageId: string): string[] {
  return [chatReplyMessageId(sessionId, triggerMessageId), subscribeGateMessageId(sessionId, triggerMessageId)];
}

export type SavedReplyRow = { id?: string; content?: string | null; metadata?: unknown };

const metaOf = (row: SavedReplyRow): Record<string, unknown> =>
  row.metadata && typeof row.metadata === "object" ? (row.metadata as Record<string, unknown>) : {};

/**
 * Is this assistant row the saved reply for the turn we are waiting on?
 * With a trigger, only that trigger's own reply counts — a background-task
 * result or team update landing meanwhile must not end the wait early and
 * leave the real reply looking lost. Without a trigger (resume/retry of
 * the newest turn) background/task rows are still excluded.
 */
export function isSavedReplyRow(row: SavedReplyRow, sessionId: string, triggerMessageId?: string): boolean {
  if (!row?.content) return false;
  const meta = metaOf(row);
  if (meta.in_progress === true) return false;
  if (triggerMessageId) {
    return (row.id !== undefined && expectedSavedReplyIds(sessionId, triggerMessageId).includes(row.id))
      || meta.reply_to === triggerMessageId;
  }
  return !meta.fromJob && !meta.taskUpdate && !meta.delegated_from && meta.welcome !== true;
}

/** Consecutive failed polls before a saved-reply watch stops holding the
 *  chat. One hung/failed read must not kill recovery; three in a row
 *  (each already timeout-bounded) means the watch itself is stuck. */
export const WATCH_REPLY_MAX_FAILURES = 3;
export function nextWatchFailure(consecutiveFailures: number): { failures: number; giveUp: boolean } {
  const failures = consecutiveFailures + 1;
  return { failures, giveUp: failures >= WATCH_REPLY_MAX_FAILURES };
}

/**
 * A reply that is still writing is never cancelled by a new start: the
 * new trigger queues behind it (Shodi behaviour). Only an empty slot, our
 * own claimed slot, or a slot whose run was explicitly stopped may start.
 */
export function replyStartDecision(
  existing: { aborted: boolean } | null | undefined,
  isOwnClaim: boolean,
): "start" | "join" {
  if (!existing || isOwnClaim || existing.aborted) return "start";
  return "join";
}

/**
 * Fetch signal for the reply request headers, linked to the live run's
 * signal (user stop still cancels the fetch) but with its OWN timeout
 * controller: aborting the live controller on a slow-headers timeout
 * also killed waitForSavedReply (its signal was already aborted, so it
 * returned false at once) and the queued-message drain behind the run,
 * surfacing an error while the server reply was still landing.
 */
export function headerTimeoutSignal(parent: AbortSignal, ms: number): {
  signal: AbortSignal;
  timedOut: () => boolean;
  /** Headers arrived: stop the timeout, keep the parent (stop) link. */
  done: () => void;
  /** Stream settled: drop the parent link. */
  dispose: () => void;
} {
  const ctl = new AbortController();
  let timedOut = false;
  const onAbort = () => ctl.abort(parent.reason);
  if (parent.aborted) ctl.abort(parent.reason);
  else parent.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => { timedOut = true; ctl.abort(new Error("Reply headers timed out")); }, ms);
  return {
    signal: ctl.signal,
    timedOut: () => timedOut,
    done: () => { clearTimeout(timer); },
    dispose: () => { clearTimeout(timer); parent.removeEventListener("abort", onAbort); },
  };
}
