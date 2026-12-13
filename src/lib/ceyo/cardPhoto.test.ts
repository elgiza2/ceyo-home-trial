import { describe, expect, it, vi } from "vitest";
import {
  advancePhoto, evictPhotoCache, openverseCandidates, preloadImage,
  resolvePhotoCandidates, stripTrackingParams, wikipediaCandidates,
  PHOTO_CACHE_PREFIX, type PhotoWalk,
} from "./cardPhoto";

const fakeStorage = (seed: Record<string, string> = {}) => {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    dump: () => Object.fromEntries(m),
  };
};
const jsonRes = (body: any) => ({ ok: true, status: 200, json: async () => body }) as Response;
const wikiBody = (...urls: string[]) => ({
  query: { pages: Object.fromEntries(urls.map((u, i) => [String(i), { index: i + 1, thumbnail: { source: u } }])) },
});
const openBody = (...urls: string[]) => ({ results: urls.map((url) => ({ url })) });
/** fetchFn routing Wikipedia vs Openverse, counting calls per source. */
const routedFetch = (wiki: any, open: any) => {
  const calls = { wiki: 0, open: 0 };
  const fetchFn = vi.fn(async (url: string) => {
    if (String(url).includes("wikipedia")) { calls.wiki++; return jsonRes(typeof wiki === "function" ? wiki() : wiki); }
    calls.open++; return jsonRes(typeof open === "function" ? open() : open);
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
};
const walk = (queue: string[] = []): PhotoWalk => ({ queue, tried: [], fetchedFallback: false, retried: false });

describe("stripTrackingParams", () => {
  it("drops utm_* and keeps real params", () => {
    expect(stripTrackingParams("https://live.staticflickr.com/1/2.jpg?utm_source=openverse&utm_medium=api&size=l"))
      .toBe("https://live.staticflickr.com/1/2.jpg?size=l");
    expect(stripTrackingParams("https://upload.wikimedia.org/thumb.jpg")).toBe("https://upload.wikimedia.org/thumb.jpg");
  });
});

describe("candidate extraction", () => {
  it("wikipedia: search-rank order, max 3, utm stripped", () => {
    const data = { query: { pages: {
      a: { index: 3, thumbnail: { source: "https://upload.wikimedia.org/c.jpg?utm_campaign=x" } },
      b: { index: 1, thumbnail: { source: "https://upload.wikimedia.org/a.jpg" } },
      c: { index: 2, thumbnail: { source: "https://upload.wikimedia.org/b.jpg" } },
      d: { index: 4, thumbnail: { source: "https://upload.wikimedia.org/d.jpg" } },
      e: { index: 5 },
    } } };
    expect(wikipediaCandidates(data)).toEqual([
      "https://upload.wikimedia.org/a.jpg",
      "https://upload.wikimedia.org/b.jpg",
      "https://upload.wikimedia.org/c.jpg",
    ]);
  });
  it("openverse: max 3 https urls, utm stripped, dupes dropped", () => {
    expect(openverseCandidates(openBody(
      "https://cdn.example/1.jpg?utm_source=openverse",
      "https://cdn.example/1.jpg",
      "https://cdn.example/2.jpg",
      "https://cdn.example/3.jpg",
      "https://cdn.example/4.jpg",
    ))).toEqual(["https://cdn.example/1.jpg", "https://cdn.example/2.jpg", "https://cdn.example/3.jpg"]);
  });
});

describe("resolvePhotoCandidates caching", () => {
  it("ignores the legacy unversioned key and writes v2", async () => {
    const storage = fakeStorage({ "ceyo-card-photo:marriott mena house": "https://dead.example/old.jpg" });
    const { fetchFn, calls } = routedFetch(wikiBody("https://upload.wikimedia.org/mena.jpg"), openBody());
    const out = await resolvePhotoCandidates("Marriott Mena House", { fetchFn, storage });
    expect(out).toEqual(["https://upload.wikimedia.org/mena.jpg"]);
    expect(calls.wiki).toBe(1);
    expect(storage.dump()["ceyo-card-photo:marriott mena house"]).toBeUndefined();
    expect(JSON.parse(storage.dump()[PHOTO_CACHE_PREFIX + "marriott mena house"]))
      .toEqual(["https://upload.wikimedia.org/mena.jpg"]);
  });
  it("serves v2 cache without fetching", async () => {
    const storage = fakeStorage({ [PHOTO_CACHE_PREFIX + "nile ritz-carlton"]: JSON.stringify(["https://upload.wikimedia.org/ritz.jpg"]) });
    const { fetchFn, calls } = routedFetch(wikiBody(), openBody());
    expect(await resolvePhotoCandidates("Nile Ritz-Carlton", { fetchFn, storage }))
      .toEqual(["https://upload.wikimedia.org/ritz.jpg"]);
    expect(calls).toEqual({ wiki: 0, open: 0 });
  });
  it("never caches a failure: next resolve refetches", async () => {
    const storage = fakeStorage();
    let attempt = 0;
    const { fetchFn, calls } = routedFetch(
      () => (++attempt === 1 ? { query: { pages: {} } } : wikiBody("https://upload.wikimedia.org/four-seasons.jpg")),
      openBody(),
    );
    expect(await resolvePhotoCandidates("Four Seasons Hotel Cairo", { fetchFn, storage })).toEqual([]);
    expect(storage.dump()).toEqual({});
    expect(await resolvePhotoCandidates("Four Seasons Hotel Cairo", { fetchFn, storage }))
      .toEqual(["https://upload.wikimedia.org/four-seasons.jpg"]);
    expect(calls.wiki).toBe(2);
  });
  it("evict clears memory + v2 storage", async () => {
    const storage = fakeStorage();
    const { fetchFn, calls } = routedFetch(wikiBody("https://upload.wikimedia.org/x.jpg"), openBody());
    await resolvePhotoCandidates("Evict Hotel", { fetchFn, storage });
    evictPhotoCache("Evict Hotel", storage);
    await resolvePhotoCandidates("Evict Hotel", { fetchFn, storage });
    expect(calls.wiki).toBe(2);
  });
});

describe("advancePhoto candidate fallback", () => {
  it("primary fails preload -> walks wiki then openverse sequentially", async () => {
    const storage = fakeStorage();
    const { fetchFn } = routedFetch(
      wikiBody("https://upload.wikimedia.org/w1.jpg", "https://upload.wikimedia.org/w2.jpg"),
      openBody("https://cdn.example/o1.jpg"),
    );
    const triedOrder: string[] = [];
    const preload = async (u: string) => { triedOrder.push(u); return u.endsWith("w2.jpg"); };
    const r = await advancePhoto("Fallback Hotel", walk(["https://blocked.example/primary.jpg?utm_source=x"]), { fetchFn, storage, preload });
    expect(r.url).toBe("https://upload.wikimedia.org/w2.jpg");
    expect(triedOrder).toEqual([
      "https://blocked.example/primary.jpg",
      "https://upload.wikimedia.org/w1.jpg",
      "https://upload.wikimedia.org/w2.jpg",
    ]);
    expect(r.queue).toEqual(["https://cdn.example/o1.jpg"]); // remaining for img onError
  });
  it("working primary never fetches fallback sources", async () => {
    const { fetchFn, calls } = routedFetch(wikiBody("https://upload.wikimedia.org/w.jpg"), openBody());
    const r = await advancePhoto("Primary Hotel", walk(["https://cdn.example/p.jpg"]),
      { fetchFn, storage: fakeStorage(), preload: async () => true });
    expect(r.url).toBe("https://cdn.example/p.jpg");
    expect(calls).toEqual({ wiki: 0, open: 0 });
    expect(r.fetchedFallback).toBe(false);
  });
  it("all candidates fail -> evicts and retries exactly once with fresh fetch", async () => {
    const storage = fakeStorage({
      [PHOTO_CACHE_PREFIX + "retry hotel"]: JSON.stringify(["https://dead.example/cached.jpg"]),
    });
    const { fetchFn, calls } = routedFetch(wikiBody("https://upload.wikimedia.org/fresh.jpg"), openBody());
    const preload = async (u: string) => u.includes("fresh");
    const r = await advancePhoto("Retry Hotel", walk(), { fetchFn, storage, preload });
    expect(r.url).toBe("https://upload.wikimedia.org/fresh.jpg");
    expect(r.retried).toBe(true);
    expect(calls.wiki).toBe(1); // cached list first (no fetch), one fresh fetch on retry
  });
  it("still failing after retry -> null, no third fetch, cache evicted", async () => {
    const storage = fakeStorage();
    const { fetchFn, calls } = routedFetch(
      wikiBody("https://dead.example/w.jpg"), openBody("https://dead.example/o.jpg"),
    );
    const r = await advancePhoto("Dead Hotel", walk(["https://dead.example/p.jpg"]),
      { fetchFn, storage, preload: async () => false });
    expect(r.url).toBeNull();
    expect(calls).toEqual({ wiki: 2, open: 2 }); // initial resolve + exactly one retry
    expect(storage.dump()).toEqual({}); // failure not cached
    // A later mount starts over instead of inheriting the failure.
    const again = await advancePhoto("Dead Hotel", walk(),
      { fetchFn, storage, preload: async (u) => u.includes("w.jpg") });
    expect(again.url).toBe("https://dead.example/w.jpg");
  });
  it("img onError advance: remaining queue first, then fallback, no re-trying shown url", async () => {
    const { fetchFn } = routedFetch(wikiBody("https://upload.wikimedia.org/w.jpg"), openBody());
    const first = await advancePhoto("OnError Hotel", walk(["https://cdn.example/p.jpg"]),
      { fetchFn, storage: fakeStorage(), preload: async () => true });
    expect(first.url).toBe("https://cdn.example/p.jpg");
    const seen: string[] = [];
    const second = await advancePhoto("OnError Hotel",
      { queue: first.queue, tried: first.tried, fetchedFallback: first.fetchedFallback, retried: first.retried },
      { fetchFn, storage: fakeStorage(), preload: async (u) => { seen.push(u); return true; } });
    expect(second.url).toBe("https://upload.wikimedia.org/w.jpg");
    expect(seen).toEqual(["https://upload.wikimedia.org/w.jpg"]); // primary not retried
  });
});

describe("preloadImage", () => {
  const fakeImage = (mode: "load" | "error" | "hang") => () => {
    const img: any = { referrerPolicy: "", naturalWidth: mode === "load" ? 900 : 0 };
    Object.defineProperty(img, "src", {
      set() {
        if (mode === "load") queueMicrotask(() => img.onload?.());
        if (mode === "error") queueMicrotask(() => img.onerror?.());
      },
    });
    return img as HTMLImageElement;
  };
  it("resolves true on load, false on error and on timeout", async () => {
    await expect(preloadImage("https://x.example/a.jpg", { createImage: fakeImage("load") })).resolves.toBe(true);
    await expect(preloadImage("https://x.example/a.jpg", { createImage: fakeImage("error") })).resolves.toBe(false);
    await expect(preloadImage("https://x.example/a.jpg", { createImage: fakeImage("hang"), timeoutMs: 20 })).resolves.toBe(false);
  });
});
