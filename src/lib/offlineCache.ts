/** @doc Per-account localStorage cache for instant app open (stale-while-revalidate).
 *  Keys use the `megsy_cache_` prefix so App's clearUserCaches wipes them on sign-out
 *  or account switch. Entries are owner-bound, versioned and size-capped. */
const PREFIX = "megsy_cache_v1:";
const MAX_BYTES = 400 * 1024;

export function cachedOwner(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem("megsy_last_user_id"); } catch { return null; }
}

export function readCache<T>(key: string, owner = cachedOwner()): T | null {
  if (!owner || typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(PREFIX + owner + ":" + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { o: string; v: T };
    if (!parsed || parsed.o !== owner) return null;
    return clean(parsed.v) as T;
  } catch { return null; }
}

/** Returns false when the entry was dropped (over the size cap or quota),
 *  so callers with a trimmable value (chat history) can retry smaller
 *  instead of silently losing the cache on every open. */
export function writeCache(key: string, value: unknown, owner = cachedOwner()): boolean {
  if (!owner || typeof window === "undefined") return false;
  try {
    const raw = JSON.stringify({ o: owner, v: value });
    if (raw.length > MAX_BYTES) return false;
    localStorage.setItem(PREFIX + owner + ":" + key, raw);
    return true;
  } catch {
    /* quota full: caching is best-effort */
    return false;
  }
}

/** Drop null/id-less rows from cached lists so a corrupt entry can't crash a screen.
 *  Identity-preserving: a clean value (the common case — up to 400KB of chat
 *  history) is returned as parsed instead of being deep-copied object by
 *  object on every read. */
function clean(v: unknown): unknown {
  if (Array.isArray(v)) {
    let out: unknown[] | null = null;
    for (let i = 0; i < v.length; i++) {
      const row = v[i];
      if (row == null || (typeof row === "object" && "id" in (row as object) && (row as { id: unknown }).id == null)) {
        out ??= v.slice(0, i);
        continue;
      }
      const cleaned = clean(row);
      if (out) out.push(cleaned);
      else if (cleaned !== row) { out = v.slice(0, i); out.push(cleaned); }
    }
    return out ?? v;
  }
  if (v && typeof v === "object") {
    let out: Record<string, unknown> | null = null;
    for (const [k, x] of Object.entries(v)) {
      const cleaned = clean(x);
      if (out) out[k] = cleaned;
      else if (cleaned !== x) { out = { ...(v as Record<string, unknown>) }; out[k] = cleaned; }
    }
    return out ?? v;
  }
  return v;
}
