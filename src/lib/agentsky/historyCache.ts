/** @doc Fitting a chat-history snapshot into the offline cache cap.
 *  The cache silently dropped any history over 400KB, so long chats paid
 *  the full cold fetch on every open. Instead keep the newest complete
 *  segments that fit: cutting only at a segment boundary (a user message
 *  or a reply run) never truncates a reply or its cards — older segments
 *  are omitted exactly as the 150-message history cap omits older ones. */
import type { RawEvent } from "./client";

/** Suffix of `events` starting at a segment boundary whose JSON fits
 *  `maxBytes` (approximately; the caller verifies with the real write).
 *  Returns the input unchanged when it already fits, [] when even the
 *  newest segment alone is too large. */
export function trimHistoryForCache(events: RawEvent[], maxBytes: number): RawEvent[] {
  const sizes = events.map((e) => JSON.stringify(e)?.length ?? 0);
  const total = sizes.reduce((sum, n) => sum + n + 1, 2);
  if (total <= maxBytes) return events;
  // Prefer starting at a user message so a cached reply keeps its question.
  const userStarts = events.flatMap((e, i) => (e.type === "user.message" ? [i] : []));
  const starts = userStarts.length ? userStarts : events.flatMap((e, i) => (e.type === "session.status_running" ? [i] : []));
  // Suffix sizes from each boundary, newest boundary last.
  let suffix = 2;
  const startSet = new Set(starts);
  const suffixAt = new Map<number, number>();
  for (let i = events.length - 1; i >= 0; i--) {
    suffix += sizes[i] + 1;
    if (startSet.has(i)) suffixAt.set(i, suffix);
  }
  for (const start of starts) {
    if ((suffixAt.get(start) ?? Infinity) <= maxBytes) return events.slice(start);
  }
  return [];
}

/** Bound a merged history to the newest `maxSegments` segments (a user
 *  message or one reply run). Merging a cached snapshot with a fresh first
 *  page can temporarily hold more than the 150-message window; this keeps
 *  transcript building and rendering bounded without cutting a segment. */
export function capHistorySegments(events: RawEvent[], maxSegments: number): RawEvent[] {
  const starts: number[] = [];
  let inRun = false;
  events.forEach((e, i) => {
    if (e.type === "user.message" && !inRun) starts.push(i);
    else if (e.type === "session.status_running") { starts.push(i); inRun = true; }
    else if (e.type === "session.status_idle") inRun = false;
  });
  return starts.length > maxSegments ? events.slice(starts[starts.length - maxSegments]) : events;
}
