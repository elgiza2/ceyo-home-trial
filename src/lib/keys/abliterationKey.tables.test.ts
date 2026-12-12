import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** abliterationKey.server: key rotation, failure cooldowns, env fallback. */

const fixture = vi.hoisted(() => ({
  dedicated: [] as Array<Record<string, unknown>>,
  pool: [] as Array<Record<string, unknown>>,
  writes: [] as Array<{ table: string; patch: unknown }>,
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: (table: string) => {
      const chain: any = {
        select: () => chain,
        eq: () => chain,
        update: (patch: unknown) => {
          fixture.writes.push({ table, patch });
          return chain;
        },
        then: (resolve: (v: { data: unknown[] }) => void) => {
          resolve({ data: table === "abliteration_keys" ? fixture.dedicated : fixture.pool });
        },
      };
      return chain;
    },
  }),
}));

import {
  clearAbliterationKeyCache,
  getAbliterationKey,
  getAbliterationKeys,
  markAbliterationFailure,
  markAbliterationUse,
} from "./abliterationKey.server";

beforeEach(() => {
  fixture.dedicated = [];
  fixture.pool = [];
  fixture.writes = [];
  vi.stubEnv("SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  vi.stubEnv("ABLITERATION_API_KEY", "");
  vi.stubEnv("VITE_ABLITERATION_API_KEY", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const db = () => {
  vi.stubEnv("SUPABASE_URL", "https://db.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-key");
};

describe("getAbliterationKeys — env only", () => {
  it("returns [] when nothing is configured", async () => {
    await expect(getAbliterationKeys()).resolves.toEqual([]);
  });
  it("reads ABLITERATION_API_KEY", async () => {
    vi.stubEnv("ABLITERATION_API_KEY", "ab-key");
    await expect(getAbliterationKeys()).resolves.toEqual([
      { id: "env", table: "env", api_key: "ab-key", failure_count: 0 },
    ]);
  });
  it("never reads VITE_ABLITERATION_API_KEY (VITE_ vars leak to the browser)", async () => {
    vi.stubEnv("VITE_ABLITERATION_API_KEY", "vite-key");
    const keys = await getAbliterationKeys();
    expect(keys.find((k) => k.api_key === "vite-key")).toBeUndefined();
  });
  it("prefers ABLITERATION_API_KEY over the Vite var", async () => {
    vi.stubEnv("ABLITERATION_API_KEY", "ab-key");
    vi.stubEnv("VITE_ABLITERATION_API_KEY", "vite-key");
    const keys = await getAbliterationKeys();
    expect(keys).toHaveLength(1);
    expect(keys[0].api_key).toBe("ab-key");
  });
  it("trims the env key", async () => {
    vi.stubEnv("ABLITERATION_API_KEY", "  ab-key  ");
    expect((await getAbliterationKeys())[0].api_key).toBe("ab-key");
  });
});

describe("getAbliterationKeys — ordering", () => {
  beforeEach(db);
  const future = new Date(Date.now() + 60_000).toISOString();
  it("orders by priority desc, then least-recently-used", async () => {
    fixture.dedicated = [
      { id: "low", api_key: "k-low", priority: 1, last_used_at: "2026-12-10T10:00:00Z", cooldown_until: null, failure_count: 0 },
      { id: "high-old", api_key: "k-high-old", priority: 5, last_used_at: "2026-12-10T09:00:00Z", cooldown_until: null, failure_count: 1 },
      { id: "high-new", api_key: "k-high-new", priority: 5, last_used_at: "2026-12-11T09:00:00Z", cooldown_until: null, failure_count: 0 },
    ];
    const keys = await getAbliterationKeys();
    expect(keys.map((k) => k.id)).toEqual(["high-old", "high-new", "low"]);
    expect(keys[0].failure_count).toBe(1);
  });
  it("cooling keys sort last, soonest-cooldown order does not apply (they stay by priority)", async () => {
    fixture.dedicated = [
      { id: "cool", api_key: "k-cool", priority: 9, last_used_at: null, cooldown_until: future, failure_count: 2 },
      { id: "ok", api_key: "k-ok", priority: 1, last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    const keys = await getAbliterationKeys();
    expect(keys.map((k) => k.id)).toEqual(["ok", "cool"]);
  });
  it("pool keys join with priority 0 after dedicated keys", async () => {
    fixture.dedicated = [
      { id: "d1", api_key: "k-d", priority: 0, last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    fixture.pool = [
      { id: "p1", api_key: "k-p", last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    const keys = await getAbliterationKeys();
    expect(keys.map((k) => k.id)).toEqual(["d1", "p1"]);
    expect(keys[1].table).toBe("provider_api_keys");
  });
  it("skips blank keys but keeps the rest", async () => {
    fixture.dedicated = [
      { id: "blank", api_key: "   ", priority: 9, last_used_at: null, cooldown_until: null, failure_count: 0 },
      { id: "real", api_key: "k-real", priority: 0, last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    expect((await getAbliterationKeys()).map((k) => k.id)).toEqual(["real"]);
  });
  it("the env key is appended after database keys, not first", async () => {
    fixture.dedicated = [
      { id: "d1", api_key: "k-d", priority: 0, last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    vi.stubEnv("ABLITERATION_API_KEY", "env-key");
    const keys = await getAbliterationKeys();
    expect(keys.map((k) => k.id)).toEqual(["d1", "env"]);
  });
  it("a null last_used_at sorts before any dated key", async () => {
    fixture.dedicated = [
      { id: "dated", api_key: "k-dated", priority: 1, last_used_at: "2026-12-11T09:00:00Z", cooldown_until: null, failure_count: 0 },
      { id: "never", api_key: "k-never", priority: 1, last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    expect((await getAbliterationKeys()).map((k) => k.id)).toEqual(["never", "dated"]);
  });
});

describe("getAbliterationKey", () => {
  it("returns '' when no key exists", async () => {
    await expect(getAbliterationKey()).resolves.toBe("");
  });
  it("returns the env key", async () => {
    vi.stubEnv("ABLITERATION_API_KEY", "env-key");
    await expect(getAbliterationKey()).resolves.toBe("env-key");
  });
  it("returns the first database key and stamps its use", async () => {
    db();
    fixture.dedicated = [
      { id: "d1", api_key: "k-d", priority: 0, last_used_at: null, cooldown_until: null, failure_count: 0 },
    ];
    await expect(getAbliterationKey()).resolves.toBe("k-d");
    expect(fixture.writes).toHaveLength(1);
    expect(fixture.writes[0].table).toBe("abliteration_keys");
    expect(fixture.writes[0].patch).toMatchObject({ last_error: null });
  });
});

describe("markAbliterationUse / markAbliterationFailure", () => {
  it("env keys are no-ops", async () => {
    const envKey = { id: "env", table: "env" as const, api_key: "k", failure_count: 0 };
    await markAbliterationUse(envKey);
    await markAbliterationFailure(envKey, 500, "boom");
    expect(fixture.writes).toHaveLength(0);
  });
  it("markAbliterationUse stamps last_used_at and clears last_error", async () => {
    db();
    await markAbliterationUse({ id: "p1", table: "provider_api_keys", api_key: "k", failure_count: 3 });
    expect(fixture.writes[0]).toEqual({
      table: "provider_api_keys",
      patch: expect.objectContaining({ last_error: null, last_used_at: expect.any(String) }),
    });
  });

  beforeEach(() => {
    db();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-11T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("401 disables the key with no cooldown", async () => {
    await markAbliterationFailure(
      { id: "d1", table: "abliteration_keys", api_key: "k", failure_count: 1 },
      401,
      "bad key",
    );
    const { patch } = fixture.writes[0];
    expect(patch).toEqual({
      failure_count: 2,
      last_error: "401: bad key",
      status: "disabled",
    });
    expect("cooldown_until" in (patch as object)).toBe(false);
  });
  it.each([
    [402, "2026-12-11T10:30:00.000Z"],
    [403, "2026-12-11T10:30:00.000Z"],
    [500, "2026-12-11T10:00:30.000Z"],
    [503, "2026-12-11T10:00:30.000Z"],
  ])("status %s cools the key until %s", async (status, until) => {
    await markAbliterationFailure(
      { id: "d1", table: "abliteration_keys", api_key: "k", failure_count: 0 },
      status as number,
      "oops",
    );
    const patch = fixture.writes[0].patch as Record<string, unknown>;
    expect(patch.cooldown_until).toBe(until);
    expect(patch.status).toBeUndefined();
    expect(patch.last_error).toBe(`${status}: oops`);
  });
  it("429 uses the Retry-After value when given, else 120s", async () => {
    await markAbliterationFailure(
      { id: "d1", table: "abliteration_keys", api_key: "k", failure_count: 0 },
      429,
      "slow",
      45,
    );
    expect((fixture.writes[0].patch as Record<string, unknown>).cooldown_until).toBe(
      "2026-12-11T10:00:45.000Z",
    );
    fixture.writes = [];
    await markAbliterationFailure(
      { id: "d1", table: "abliteration_keys", api_key: "k", failure_count: 0 },
      429,
      "slow",
    );
    expect((fixture.writes[0].patch as Record<string, unknown>).cooldown_until).toBe(
      "2026-12-11T10:02:00.000Z",
    );
  });
  it("truncates a long error to 500 chars", async () => {
    await markAbliterationFailure(
      { id: "d1", table: "abliteration_keys", api_key: "k", failure_count: 0 },
      500,
      "x".repeat(600),
    );
    expect(((fixture.writes[0].patch as Record<string, unknown>).last_error as string).length).toBe(500);
  });
});

describe("clearAbliterationKeyCache", () => {
  it("is a no-op that returns undefined", () => {
    expect(clearAbliterationKeyCache()).toBeUndefined();
  });
});
