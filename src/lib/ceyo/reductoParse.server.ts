/** @doc Server-only Reducto document-parse fallback (PDF/DOCX/XLSX/PPTX/images).
 * Key from provider_api_keys pool "reducto" or REDUCTO_API_KEY env (Lovable secret).
 * Fail-soft: returns null on any failure so callers keep their existing path. */
import { getProviderKeyChoice, isKeyFailure, markProviderKeyFailed, markProviderKeyOk } from "@/lib/keys/providerKey.server";

export const REDUCTO_EXTENSIONS = /\.(pdf|docx|xlsx|xls|pptx|png|jpe?g|webp|tiff?)$/i;
export const isReductoDocument = (name: string) => REDUCTO_EXTENSIONS.test(name);

/** Extract markdown text from a Reducto /parse payload (full or url result). */
export function mapReductoChunks(payload: any): string {
  const chunks: any[] = Array.isArray(payload?.result?.chunks) ? payload.result.chunks
    : Array.isArray(payload?.chunks) ? payload.chunks : [];
  return chunks.map((c) => String(c?.content || "").trim()).filter(Boolean).join("\n\n").trim();
}

async function reductoFetch(key: string, path: string, init: RequestInit, timeoutMs: number) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), timeoutMs);
  try {
    return await fetch(`https://platform.reducto.ai${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${key}`, ...(init.headers || {}) },
      signal: c.signal,
    });
  } finally { clearTimeout(t); }
}

/** Parse a document file (bytes) or public URL into markdown text, or null. */
export async function reductoParse(
  input: { file: Blob; name: string } | { url: string },
  opts: { timeoutMs?: number; maxKeyAttempts?: number; maxChars?: number } = {},
): Promise<{ content: string; pages?: number } | null> {
  const tried: string[] = [];
  for (let a = 0; a < (opts.maxKeyAttempts ?? 2); a++) {
    let choice: any = null;
    try { choice = await getProviderKeyChoice("reducto", tried); } catch { return null; }
    if (!choice?.key) return null;
    tried.push(choice.key);
    try {
      let inputRef: string;
      if ("url" in input) {
        if (!/^https:\/\//.test(input.url)) return null;
        inputRef = input.url;
      } else {
        const form = new FormData();
        form.append("file", input.file, input.name);
        const up = await reductoFetch(choice.key, "/upload", { method: "POST", body: form }, opts.timeoutMs ?? 60_000);
        const upText = await up.text();
        if (!up.ok) {
          if (isKeyFailure(up.status)) { await markProviderKeyFailed("reducto", choice.key, up.status, upText.slice(0, 200)).catch(() => undefined); continue; }
          return null;
        }
        inputRef = String(JSON.parse(upText)?.file_id || "");
        if (!inputRef) return null;
      }
      const r = await reductoFetch(choice.key, "/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ input: inputRef, settings: { model: "r-1" } }),
      }, opts.timeoutMs ?? 120_000);
      const text = await r.text();
      if (!r.ok) {
        if (isKeyFailure(r.status)) { await markProviderKeyFailed("reducto", choice.key, r.status, text.slice(0, 200)).catch(() => undefined); continue; }
        return null;
      }
      let j: any; try { j = JSON.parse(text); } catch { return null; }
      let content = mapReductoChunks(j);
      if (!content && j?.result?.type === "url" && /^https:\/\//.test(String(j.result.url || ""))) {
        const fetched = await fetch(j.result.url).then((x) => x.json()).catch(() => null);
        content = mapReductoChunks(fetched);
      }
      if (!content) return null;
      await markProviderKeyOk("reducto", choice.key).catch(() => undefined);
      return { content: content.slice(0, opts.maxChars ?? 100_000), pages: Number(j?.usage?.num_pages) || undefined };
    } catch { return null; }
  }
  return null;
}
