import { useEffect, useState } from "react";
// Hamza's approved preview file (2.4MB, mostly inline PNGs) must NOT be
// inlined into the JS bundle via ?raw: that made every app/welcome load
// download+parse ~2.4MB of JS string (gzip 1.25MB) before first paint,
// duplicated in two chunks. As a ?url asset it is one static file the
// CDN serves compressed and the browser caches immutably (hashed name,
// force-cache: no 2.4MB revalidation on every open);
// the JS chunks drop by ~2.4MB each. Bytes are identical (md5 unchanged).
import previewUrl from "./ceyo-full-preview.html?url";

let cached: string | null = null;
let inflight: Promise<string> | null = null;

export function loadPreviewHtml(): Promise<string> {
  if (cached) return Promise.resolve(cached);
  inflight ??= fetch(previewUrl, { cache: "force-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`preview ${r.status}`);
      return r.text();
    })
    .then((t) => (cached = t))
    .catch((e) => {
      inflight = null;
      throw e;
    });
  return inflight;
}

/** Preview HTML text, null while loading. Retries once on failure. */
export function usePreviewHtml(): string | null {
  const [html, setHtml] = useState<string | null>(cached);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (html) return;
    let alive = true;
    let tries = 0;
    const attempt = (): Promise<string> =>
      loadPreviewHtml().catch((e) => {
        if (++tries < 4) return new Promise((r) => setTimeout(r, 800 * tries)).then(attempt);
        throw e;
      });
    attempt()
      .then((t) => alive && setHtml(t))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [html]);
  // Visible failure instead of an endless loading screen; the shell
  // renders its retry state when this sentinel is returned.
  return html ?? (failed ? "" : null);
}
