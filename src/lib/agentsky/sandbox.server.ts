/** Server-side sandbox for agent tools: code execution, web search/fetch.
 *  Runs on the server (not the browser Worker): blocks private networks,
 *  caps output, and never leaks secrets. */
const MAX_OUTPUT = 8000;
const clip = (s: string) => (s.length > MAX_OUTPUT ? `${s.slice(0, MAX_OUTPUT)}\n…[truncated]` : s);

function isBlockedHost(host: string): boolean {
  const h = host.toLowerCase();
  return (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h.endsWith(".local") ||
    /^(10|127)\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h === "169.254.169.254" ||
    h === "metadata.google.internal"
  );
}

/** Runs model code on the isolated E2B cloud computer; fails closed without a key. */
export async function runSandboxCode(
  code: string,
  timeoutMs = 15_000,
  language: unknown = "javascript",
): Promise<{ ok: boolean; output: string }> {
  const { runOnce } = await import("@/lib/computer/e2b.server");
  const { normalizeLanguage } = await import("@/lib/computer/execution");
  return runOnce(code, normalizeLanguage(language), timeoutMs);
}

export async function serverWebFetch(rawUrl: string): Promise<{ ok: boolean; output: string }> {
  let parsed: URL;
  try { parsed = new URL(rawUrl); } catch { return { ok: false, output: "Invalid URL" }; }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:")
    return { ok: false, output: "Only http/https URLs are allowed" };
  // Fast private-host rejection; ssrfGuard below still validates DNS and
  // every redirect hop. A blocked URL must never reach the extractor
  // fallback either.
  if (isBlockedHost(parsed.hostname))
    return { ok: false, output: "Private network addresses are blocked" };
  let last = "";
  try {
    // DNS-validated, redirect-revalidated fetch (ssrfGuard) — never a raw
    // fetch of a model/user-supplied URL.
    const { safeFetch } = await import("@/lib/search/ssrfGuard");
    const { response: resp } = await safeFetch(parsed.toString(), {
      headers: { Accept: "text/plain", "User-Agent": "MegsyAgent/1.0" },
      signal: AbortSignal.timeout(20_000),
    });
    if (!resp.ok) last = `Fetch failed with ${resp.status}`;
    else {
      const text = (await resp.text()).slice(0, 2_000_000);
      if (text.trim().length > 50) return { ok: true, output: clip(text) };
      last = "Page returned almost no text";
    }
  } catch (e: any) {
    // SSRF guard rejection is terminal: do not hand the URL to the
    // extractor fallback.
    if (String(e?.message || e).startsWith("blocked:"))
      return { ok: false, output: "Private network addresses are blocked" };
    last = `Fetch failed: ${String(e?.message || e).slice(0, 200)}`;
  }
  try {
    const { nimbleExtract } = await import("@/lib/search/nimbleCore.server");
    const page = await nimbleExtract(parsed.toString());
    if (page) return { ok: true, output: clip(page.text) };
  } catch { /* fall through */ }
  return { ok: false, output: last || "Fetch failed" };
}

export async function serverWebSearch(
  query: string,
  news = false,
): Promise<{ ok: boolean; output: string }> {
  const q = query.trim().slice(0, 300);
  if (!q) return { ok: false, output: "A query is required." };
  const { webSearch } = await import("@/lib/search/webSearchCore.server");
  const r = await webSearch(q, 8, 0, news ? { focus: "news", timeRange: "week" } : {});
  if (!r.results.length) return { ok: false, output: r.error || "No results" };
  return { ok: true, output: clip(r.results.map((x) => `- ${x.title}\n  ${x.url}\n  ${x.snippet}`).join("\n")) };
}
