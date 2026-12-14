/**
 * Auto-start voice-call intent handed to the website in the URL.
 *
 * The Android assistant / Dynamic Island WebView loads `/chat?voice=1`
 * (older builds used `?ceyoCall=1`). The website must act on that itself:
 * `/chat` redirects to the bot home, and the composer voice button only
 * exists inside an open chat, so waiting for a button tap left the island
 * on "Wait" forever with no call ever starting.
 *
 * The intent is captured once, stripped from the address bar (a reload
 * must never restart a call), and kept in sessionStorage briefly so the
 * two consumers can race safely: CallHost starts the call, AgentHubPage
 * opens the primary bot's chat behind it. Only CallHost consumes it.
 */
const KEY = "ceyo:voice-call-intent";
const FRESH_MS = 120_000;
const PARAMS = ["voice", "ceyoCall"] as const;

function store(): Storage | null {
  try { return typeof window === "undefined" ? null : window.sessionStorage; } catch { return null; }
}

/** True while a captured intent is still fresh enough to act on. */
export function peekVoiceCallIntent(now = Date.now()): boolean {
  const raw = store()?.getItem(KEY);
  const at = raw ? Number(raw) : NaN;
  if (!Number.isFinite(at) || now - at > FRESH_MS) {
    if (raw) store()?.removeItem(KEY);
    return false;
  }
  return true;
}

/**
 * Read `?voice=1` / `?ceyoCall=1` from the URL, strip it, and remember it.
 * Returns true when an intent is pending (just captured or captured by the
 * other consumer a moment ago).
 */
export function captureVoiceCallIntent(href?: string): boolean {
  if (typeof window === "undefined") return false;
  const url = new URL(href ?? window.location.href);
  const asked = PARAMS.some((p) => url.searchParams.get(p) === "1");
  if (!asked) return peekVoiceCallIntent();
  for (const p of PARAMS) url.searchParams.delete(p);
  if (!href) window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  try { store()?.setItem(KEY, String(Date.now())); } catch { /* in-memory callers still see `asked` */ }
  return true;
}

/** CallHost only: take the intent so it can never start a second call. */
export function consumeVoiceCallIntent(): boolean {
  const fresh = peekVoiceCallIntent();
  store()?.removeItem(KEY);
  return fresh;
}
