/**
 * Warm the voice-call path on call intent only (hover/focus/press of the
 * call button, or voice=1/prewarm entry) — never merely because a chat
 * opened: the
 * livekit-client chunk and the voice catalogue load in the background so a
 * call tap goes straight to token + mic. Failures are silent — the call
 * path itself reports real errors.
 */
let preloaded = false;

export function preloadCall(immediate = false): void {
  if (preloaded || typeof window === "undefined") return;
  preloaded = true;
  const warm = () => {
    void import("@/lib/livekit/livekitCall").catch(() => { preloaded = false; });
    void import("@/lib/audio/voiceClient")
      .then(({ getVoices }) => getVoices())
      .catch(() => {});
    // Warm auth session + the token endpoint's TLS/server path so the tap
    // does not pay cold connection setup (measured ~2s unauthenticated).
    void import("@/integrations/supabase/client")
      .then(({ supabase }) => supabase.auth.getSession())
      .catch(() => {});
    void fetch("/api/livekit-call", { method: "OPTIONS" }).catch(() => {});
  };
  if (immediate) { warm(); return; }
  const idle = (window as { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void }).requestIdleCallback;
  if (idle) idle(warm, { timeout: 3000 });
  else setTimeout(warm, 800);
}
