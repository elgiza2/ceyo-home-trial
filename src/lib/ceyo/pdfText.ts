/** Pure local PDF text extraction (client + server): literal Tj/TJ strings,
 * including FlateDecode-compressed content streams — the common case that
 * made the old fallback return "" and the route answer 502. */

function stringsFrom(raw: string): string[] {
  const out: string[] = [];
  for (const m of raw.matchAll(/\((?:\\.|[^()\\]){2,}\)\s*Tj/g))
    out.push(m[0].slice(1, m[0].lastIndexOf(")")).replace(/\\([()\\])/g, "$1"));
  for (const m of raw.matchAll(/\[((?:\((?:\\.|[^()\\])*\)|-?\d+(?:\.\d+)?|\s)+)\]\s*TJ/g))
    for (const t of m[1].matchAll(/\((?:\\.|[^()\\])*\)/g))
      out.push(t[0].slice(1, -1).replace(/\\([()\\])/g, "$1"));
  // Hex strings <...> Tj (UTF-16BE when BOM present)
  for (const m of raw.matchAll(/<([0-9a-fA-F\s]{4,})>\s*Tj/g)) {
    const hex = m[1].replace(/\s/g, "");
    if (hex.length % 2) continue;
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    const text = bytes[0] === 0xfe && bytes[1] === 0xff
      ? new TextDecoder("utf-16be").decode(bytes.slice(2))
      : new TextDecoder("latin1").decode(bytes);
    if (/[\p{L}\p{N}]/u.test(text)) out.push(text);
  }
  return out;
}

export function extractPdfText(bytes: Uint8Array): string {
  return stringsFrom(new TextDecoder("latin1").decode(bytes)).join(" ").replace(/\s+/g, " ").trim();
}

async function inflate(data: Uint8Array): Promise<Uint8Array | null> {
  for (const format of ["deflate", "deflate-raw"] as const) {
    try {
      const ds = new DecompressionStream(format);
      const writer = ds.writable.getWriter();
      void writer.write(data as BufferSource).then(() => writer.close()).catch(() => undefined);
      const reader = ds.readable.getReader(); const chunks: Uint8Array[] = [];
      for (;;) { const { done, value } = await reader.read(); if (done) break; if (value) chunks.push(value); }
      const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
      let off = 0; for (const c of chunks) { out.set(c, off); off += c.length; }
      return out;
    } catch { /* try next format */ }
  }
  return null;
}

/** Async variant that also inflates FlateDecode streams before extracting. */
export async function extractPdfTextAsync(bytes: Uint8Array): Promise<string> {
  const direct = extractPdfText(bytes);
  const raw = new TextDecoder("latin1").decode(bytes);
  const parts = direct ? [direct] : [];
  for (const m of raw.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) continue;
    let slice = bytes.slice(start, end);
    while (slice.length && (slice[slice.length - 1] === 0x0a || slice[slice.length - 1] === 0x0d))
      slice = slice.slice(0, -1);
    const inflated = await inflate(slice);
    if (!inflated) continue;
    const text = stringsFrom(new TextDecoder("latin1").decode(inflated)).join(" ").trim();
    if (text && !parts.includes(text)) parts.push(text);
  }
  return parts.join(" ").replace(/\s+/g, " ").trim();
}
