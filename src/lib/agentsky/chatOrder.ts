/** @doc Canonical chat-list ordering. One comparator everywhere (home list,
 *  search, cache, store) so rows never reshuffle between paint and refresh:
 *  pinned first, then latest activity, then stable name/id tie-breaks.
 *  Activity is updatedAt (last message), never createdAt (thread birth) —
 *  using createdAt made active old chats look idle and unread dots wrong. */
export type SessionLike = { id: string; createdAt?: string; updatedAt?: string };
const ts = (v?: string) => { const t = v ? Date.parse(v) : NaN; return Number.isFinite(t) ? t : 0; };
export const sessionActivity = (s: SessionLike) => Math.max(ts(s.updatedAt), ts(s.createdAt));

export function compareSessions(a: SessionLike, b: SessionLike): number {
  return sessionActivity(b) - sessionActivity(a)
    || ts(b.createdAt) - ts(a.createdAt)
    || a.id.localeCompare(b.id);
}
/** Dedupe by id keeping the freshest copy, newest activity first. */
export function sortSessions<T extends SessionLike>(sessions: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const s of sessions) {
    if (!s?.id) continue;
    const prev = byId.get(s.id);
    if (!prev || compareSessions(s, prev) <= 0) byId.set(s.id, s);
  }
  return [...byId.values()].sort(compareSessions);
}
/** Merge a fresh fetch over the current list: fresh rows win, but a local
 *  row with newer activity (just sent, fetch raced it) is never regressed,
 *  and rows missing from a partial/stale fetch are kept. */
export function mergeSessions<T extends SessionLike>(current: readonly T[], fresh: readonly T[]): T[] {
  const byId = new Map<string, T>();
  for (const s of current) if (s?.id) byId.set(s.id, s);
  for (const s of fresh) {
    if (!s?.id) continue;
    const prev = byId.get(s.id);
    byId.set(s.id, prev && sessionActivity(prev) > sessionActivity(s) ? { ...s, updatedAt: prev.updatedAt } : s);
  }
  return sortSessions([...byId.values()]);
}
export function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  return items.filter((i) => !!i?.id && !seen.has(i.id) && (seen.add(i.id), true));
}
export type ChatRow = { key: string; name: string; activity: number; pinned: boolean };
export function compareChatRows(a: ChatRow, b: ChatRow): number {
  return Number(b.pinned) - Number(a.pinned)
    || b.activity - a.activity
    || a.name.localeCompare(b.name)
    || a.key.localeCompare(b.key);
}
export const sortChatRows = <T extends ChatRow>(rows: readonly T[]): T[] => [...rows].sort(compareChatRows);
