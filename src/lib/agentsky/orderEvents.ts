/** Order history events chronologically without breaking a reply's internal
 * sequence. Events are grouped into segments (a standalone user message, or
 * one assistant run from session.status_running to session.status_idle);
 * segments sort by their earliest timestamp, stable for ties, and duplicate
 * event ids keep only the first copy. Fixes bubbles from another session /
 * embedded transcripts appearing below newer exchanges. */
export type OrderableEvent = { id: string; type: string; at?: string };

export function orderHistoryEvents<T extends OrderableEvent>(events: T[]): T[] {
  const seen = new Set<string>();
  const deduped = events.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  const segments: { key: number; seq: number; events: T[] }[] = [];
  let current: T[] | null = null;
  let inRun = false;
  const flush = () => { if (current?.length) segments.push({ key: segmentKey(current), seq: segments.length, events: current }); current = null; };
  for (const e of deduped) {
    if (e.type === "user.message" && !inRun) { flush(); segments.push({ key: ts(e.at), seq: segments.length, events: [e] }); continue; }
    if (e.type === "session.status_running") { flush(); inRun = true; }
    (current ??= []).push(e);
    if (e.type === "session.status_idle") { flush(); inRun = false; }
  }
  flush();
  return segments
    .sort((a, b) => (a.key - b.key) || (a.seq - b.seq))
    .flatMap((s) => s.events);
}
const ts = (at?: string) => { const t = at ? Date.parse(at) : NaN; return Number.isFinite(t) ? t : Number.MAX_SAFE_INTEGER; };
const segmentKey = (events: OrderableEvent[]) => Math.min(...events.map((e) => ts(e.at)));
