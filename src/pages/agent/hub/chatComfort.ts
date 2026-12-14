/** @doc Chat comfort helpers: drafts, scroll restore, keyboard viewport. */

const DRAFT_PREFIX = "ceyo-draft:";
const SCROLL_KEY = "ceyo-chat-scroll";
const MAX_DRAFT = 8000;

function storage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try { return window[kind]; } catch { return null; }
}

export function loadDraft(key: string | undefined): string {
  if (!key) return "";
  try { return (storage("localStorage")?.getItem(DRAFT_PREFIX + key) || "").slice(0, MAX_DRAFT); } catch { return ""; }
}

export function saveDraft(key: string | undefined, text: string): void {
  if (!key) return;
  try {
    const store = storage("localStorage");
    if (!store) return;
    if (text) store.setItem(DRAFT_PREFIX + key, text.slice(0, MAX_DRAFT));
    else store.removeItem(DRAFT_PREFIX + key);
  } catch { /* private mode / quota: draft simply is not kept */ }
}

export type SavedScroll = { top: number; pinned: boolean };

export function loadScroll(key: string): SavedScroll | null {
  try {
    const raw = storage("sessionStorage")?.getItem(SCROLL_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedScroll>) : {};
    const hit = map[key];
    return hit && Number.isFinite(hit.top) ? { top: Math.max(0, hit.top), pinned: Boolean(hit.pinned) } : null;
  } catch { return null; }
}

export function saveScroll(key: string, value: SavedScroll): void {
  try {
    const store = storage("sessionStorage");
    if (!store) return;
    const raw = store.getItem(SCROLL_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedScroll>) : {};
    delete map[key]; // re-insert so eviction below drops least-recently-saved, not this chat
    map[key] = value;
    // Keep only the most recent chats so this never grows unbounded.
    const keys = Object.keys(map);
    for (const stale of keys.slice(0, Math.max(0, keys.length - 30))) delete map[stale];
    store.setItem(SCROLL_KEY, JSON.stringify(map));
  } catch { /* ignore */ }
}

/** Near enough to the end that new messages should keep the view glued there. */
export function isNearBottom(scrollHeight: number, scrollTop: number, clientHeight: number, slack = 120): boolean {
  return scrollHeight - scrollTop - clientHeight < slack;
}

/**
 * Direction-aware auto-follow. The old rule re-pinned on every scroll event
 * while within slack of the bottom, so a reader dragging up a little was
 * instantly re-glued and the next streamed token / resize yanked them back
 * down — the chat "got lost" and jumped. Moving up always releases; only
 * moving down into the slack zone (or landing on the very bottom) re-pins.
 */
export function nextPinned(opts: { prevTop: number; top: number; scrollHeight: number; clientHeight: number; wasPinned: boolean }): boolean {
  const distance = opts.scrollHeight - opts.top - opts.clientHeight;
  if (distance <= 24) return true;
  if (opts.top < opts.prevTop - 1) return false;
  if (opts.top > opts.prevTop + 1) return distance < 120;
  return opts.wasPinned && distance < 120;
}

/** Enter sends only with a real keyboard; on touch it inserts a newline (no accidental sends). */
export function shouldSendOnEnter(finePointer: boolean): boolean {
  return finePointer;
}

export function hasFinePointer(): boolean {
  try { return window.matchMedia("(pointer: fine)").matches; } catch { return true; }
}

/** Textarea taller than one line (~40px incl. padding) means the composer is multi-line. */
export function isMultiline(scrollHeight: number): boolean {
  return scrollHeight > 44;
}
