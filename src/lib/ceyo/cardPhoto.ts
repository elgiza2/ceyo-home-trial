/** @doc Real photos for interactive cards (hotels/places/products).
 * Model-supplied image URLs are often missing or hotlink-blocked, so the
 * card walks a candidate list instead of trusting one URL: the item's own
 * image first, then up to 3 Wikipedia page thumbnails and up to 3 Openverse
 * results for the title. Every candidate is preloaded with Image() before it
 * is shown; a load failure advances to the next candidate, and when the
 * whole list fails the cache is evicted and resolution retries exactly once
 * with a fresh fetch. Failures are never cached (the old resolver cached a
 * null in memory forever, so one transient failure blanked the card for the
 * whole session), and the localStorage cache is versioned (v2) so entries
 * written by the old single-URL resolver are ignored. */

export const PHOTO_CACHE_PREFIX = "ceyo-card-photo:v2:";
const LEGACY_CACHE_PREFIX = "ceyo-card-photo:";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export type PhotoDeps = {
  fetchFn?: typeof fetch;
  storage?: StorageLike | null;
  preload?: (url: string) => Promise<boolean>;
};

const keyOf = (title: string) => title.trim().toLowerCase();
const defaultStorage = (): StorageLike | null => {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
};

/** Tracking params (Openverse/Flickr URLs often carry utm_*) can break
 *  hotlink rules and pollute the cache key space; drop them, keep the rest. */
export function stripTrackingParams(raw: string): string {
  try {
    const u = new URL(raw);
    for (const k of [...u.searchParams.keys()]) if (/^utm_/i.test(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return raw; }
}

const cleanCandidate = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = stripTrackingParams(v.trim().replace(/^http:\/\//i, "https://"));
  return /^https:\/\/[^\s]+$/i.test(t) ? t : null;
};

export function mergePhotoCandidates(...lists: (string | null | undefined)[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const list of lists) for (const v of list) {
    const c = cleanCandidate(v);
    if (c && !seen.has(c)) { seen.add(c); out.push(c); }
  }
  return out;
}

/** Wikipedia generator=search pages carry a 1-based `index` = search rank;
 *  Object.values order is not rank order, so sort before taking 3. */
export function wikipediaCandidates(data: any): string[] {
  const pages = Object.values(data?.query?.pages ?? {}) as any[];
  pages.sort((a, b) => (Number(a?.index) || 99) - (Number(b?.index) || 99));
  return mergePhotoCandidates(pages.map((pg) => pg?.thumbnail?.source)).slice(0, 3);
}

export function openverseCandidates(data: any): string[] {
  const results = Array.isArray(data?.results) ? data.results : [];
  return mergePhotoCandidates(results.map((r: any) => r?.url ?? r?.thumbnail)).slice(0, 3);
}

/** Preload before showing: resolves true only when the image really loads,
 *  so a 403/hotlink-blocked candidate never flashes as a broken <img>. */
export function preloadImage(
  url: string,
  opts: { timeoutMs?: number; createImage?: () => HTMLImageElement } = {},
): Promise<boolean> {
  return new Promise((resolve) => {
    let done = false;
    const finish = (ok: boolean) => { if (!done) { done = true; clearTimeout(timer); resolve(ok); } };
    const timer = setTimeout(() => finish(false), opts.timeoutMs ?? 8000);
    try {
      const img = opts.createImage ? opts.createImage() : new Image();
      img.referrerPolicy = "no-referrer";
      img.onload = () => finish(img.naturalWidth === undefined || img.naturalWidth > 0);
      img.onerror = () => finish(false);
      img.src = url;
    } catch { finish(false); }
  });
}

/* In-memory cache holds only non-empty candidate lists; an empty/failed
 * resolution is dropped so the next mount (or the retry below) tries again. */
const memoryCache = new Map<string, string[]>();
const inflight = new Map<string, Promise<string[]>>();

export function evictPhotoCache(title: string, storage: StorageLike | null = defaultStorage()): void {
  const key = keyOf(title);
  memoryCache.delete(key);
  inflight.delete(key);
  try { storage?.removeItem(PHOTO_CACHE_PREFIX + key); } catch { /* ignore */ }
}

async function fetchJson(fetchFn: typeof fetch, url: string): Promise<any> {
  const signal = (AbortSignal as any).timeout?.(8000);
  const res = await fetchFn(url, signal ? { signal } : undefined);
  if (!res.ok) throw new Error(`photo source ${res.status}`);
  return res.json();
}

async function fetchCandidates(title: string, fetchFn: typeof fetch): Promise<string[]> {
  const wikiQ = new URLSearchParams({ action: "query", generator: "search", gsrsearch: title, gsrnamespace: "0", gsrlimit: "3", prop: "pageimages", piprop: "thumbnail", pithumbsize: "900", format: "json", origin: "*" });
  const openQ = new URLSearchParams({ q: title, page_size: "3", license_type: "all" });
  const [wiki, open] = await Promise.allSettled([
    fetchJson(fetchFn, `https://en.wikipedia.org/w/api.php?${wikiQ}`),
    fetchJson(fetchFn, `https://api.openverse.org/v1/images/?${openQ}`),
  ]);
  return mergePhotoCandidates(
    wiki.status === "fulfilled" ? wikipediaCandidates(wiki.value) : [],
    open.status === "fulfilled" ? openverseCandidates(open.value) : [],
  );
}

/** Candidate list for a title: Wikipedia (3) then Openverse (3), deduped,
 *  utm-stripped. Served from the v2 cache when present; the legacy
 *  unversioned key is ignored (and removed) so stale single-URL entries
 *  from the old resolver can never blank a card again. */
export function resolvePhotoCandidates(title: string, deps: PhotoDeps = {}): Promise<string[]> {
  const key = keyOf(title);
  if (!key) return Promise.resolve([]);
  const hit = memoryCache.get(key);
  if (hit?.length) return Promise.resolve([...hit]);
  const pending = inflight.get(key);
  if (pending) return pending;
  const storage = deps.storage === undefined ? defaultStorage() : deps.storage;
  const work = (async (): Promise<string[]> => {
    try { storage?.removeItem(LEGACY_CACHE_PREFIX + key); } catch { /* ignore */ }
    try {
      const raw = storage?.getItem(PHOTO_CACHE_PREFIX + key);
      if (raw) {
        const parsed = JSON.parse(raw);
        const cached = mergePhotoCandidates(Array.isArray(parsed) ? parsed : [parsed]);
        if (cached.length) { memoryCache.set(key, cached); return [...cached]; }
      }
    } catch { /* corrupt cache entry: refetch below */ }
    const fresh = await fetchCandidates(title, deps.fetchFn ?? fetch).catch(() => [] as string[]);
    if (fresh.length) {
      memoryCache.set(key, fresh);
      try { storage?.setItem(PHOTO_CACHE_PREFIX + key, JSON.stringify(fresh)); } catch { /* ignore */ }
    }
    return fresh;
  })().finally(() => { if (inflight.get(key) === work) inflight.delete(key); });
  inflight.set(key, work);
  return work;
}

export type PhotoWalk = {
  /** Untried candidates still queued (starts as [item.image] or []). */
  queue: string[];
  /** Every URL already attempted for this item, across advances. */
  tried: string[];
  /** Fallback candidates were already resolved from Wikipedia/Openverse. */
  fetchedFallback: boolean;
  /** The one fresh-fetch retry was already spent. */
  retried: boolean;
};
export type PhotoAdvance = PhotoWalk & { url: string | null };

/** Walk candidates sequentially until one preloads. When the queue runs
 *  dry: first resolve the Wikipedia/Openverse candidates, then (once only)
 *  evict the cache and retry with a fresh fetch. Returns url=null when
 *  nothing real loads; the cache is left evicted so a later mount retries
 *  instead of inheriting a cached failure. */
export async function advancePhoto(title: string, walk: PhotoWalk, deps: PhotoDeps = {}): Promise<PhotoAdvance> {
  const preload = deps.preload ?? ((u: string) => preloadImage(u));
  const tried = [...walk.tried];
  let queue = mergePhotoCandidates(walk.queue).filter((u) => !tried.includes(u));
  let { fetchedFallback, retried } = walk;
  for (;;) {
    while (queue.length) {
      const [url, ...rest] = queue;
      queue = rest;
      tried.push(url);
      if (await preload(url)) return { url, queue, tried, fetchedFallback, retried };
    }
    if (!fetchedFallback) {
      fetchedFallback = true;
      queue = (await resolvePhotoCandidates(title, deps)).filter((u) => !tried.includes(u));
      continue;
    }
    if (!retried) {
      retried = true;
      evictPhotoCache(title, deps.storage === undefined ? defaultStorage() : deps.storage);
      queue = (await resolvePhotoCandidates(title, deps)).filter((u) => !tried.includes(u));
      continue;
    }
    evictPhotoCache(title, deps.storage === undefined ? defaultStorage() : deps.storage);
    return { url: null, queue: [], tried, fetchedFallback, retried };
  }
}
