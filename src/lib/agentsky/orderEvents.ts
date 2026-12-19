/** Order history events chronologically without breaking a reply's internal
 * sequence. Segments (standalone user message, or one assistant run) sort by
 * the run's own start — an embedded user copy inside a transcript must not
 * pull the whole reply before its question. Duplicate ids keep the LAST
 * copy: merges pass stale/cached events first and fresh history last, so
 * edits, pins and delivery state update instead of freezing at first paint.
 * Unstamped live segments stay at the end, stable. */
export type OrderableEvent = { id: string; type: string; at?: string };

export function orderHistoryEvents<T extends OrderableEvent>(events: T[]): T[] {
  const lastIndex = new Map<string, number>();
  events.forEach((e, i) => lastIndex.set(e.id, i));
  const deduped = events.filter((e, i) => lastIndex.get(e.id) === i);
  const segments: { key: number; seq: number; rank: number; events: T[] }[] = [];
  let current: T[] | null = null;
  let inRun = false;
  const flush = () => { if (current?.length) segments.push({ key: segmentKey(current), seq: segments.length, rank: 1, events: current }); current = null; };
  for (const e of deduped) {
    if (e.type === "user.message" && !inRun) { flush(); segments.push({ key: ts(e.at), seq: segments.length, rank: 0, events: [e] }); continue; }
    if (e.type === "session.status_running") { flush(); inRun = true; }
    (current ??= []).push(e);
    if (e.type === "session.status_idle") { flush(); inRun = false; }
  }
  flush();
  return segments.sort((a, b) => (a.key - b.key) || (a.rank - b.rank) || (a.seq - b.seq)).flatMap((s) => s.events);
}
export function insertLiveEvents<T extends OrderableEvent>(existing: T[], incoming: T[]): T[] {
  if (!incoming.length) return existing;
  return orderHistoryEvents([...existing, ...incoming]);
}
const ts = (at?: string) => { const t = at ? Date.parse(at) : NaN; return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER; };
const segmentKey = (events: OrderableEvent[]) => {
  // Run start is its status_running stamp (the assistant row's created_at).
  // Never min() across the run: an old embedded/tool timestamp inside a
  // later reply would drag the whole reply above newer user messages, and
  // unstamped plain replies (ack/limit) sorted at MAX, below everything.
  const run = events.find((e) => e.type === "session.status_running" && Number.isFinite(Date.parse(e.at || "")));
  if (run) return ts(run.at);
  const own = events.find((e) => e.type !== "user.message" && Number.isFinite(Date.parse(e.at || "")));
  if (own) return ts(own.at);
  const any = events.find((e) => Number.isFinite(Date.parse(e.at || "")));
  return any ? ts(any.at) : Number.MAX_SAFE_INTEGER;
};
