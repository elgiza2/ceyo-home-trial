import { afterEach, describe, expect, it, vi } from "vitest";

/** apiSiteProviderKey: Supabase pool first (status='active'), env fallback. */
const fixture = vi.hoisted(() => ({
  row: null as { api_key: string } | null,
  error: null as unknown,
  eqCalls: [] as Array<[string, unknown]>,
  events: [] as string[],
  rpcImpl: null as null | ((name: string, args: any) => Promise<any>),
}));
const defaultRpc = async (name: string) => {
  fixture.events.push(`rpc:${name}`);
  if (name === "charge_agent_usage") return { data: { ok: true }, error: null };
  if (name === "check_api_rate_limit_for") return { data: [{ allowed: true, retry_after: 0 }], error: null };
  return { data: null, error: null };
};
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      const chain: any = {};
      chain.select = () => chain;
      chain.eq = (col: string, val: unknown) => { fixture.eqCalls.push([col, val]); return chain; };
      chain.order = () => chain;
      chain.limit = () => chain;
      chain.maybeSingle = async () => ({ data: fixture.row, error: fixture.error });
      chain.insert = async () => ({ error: null });
      chain.update = () => chain;
      return chain;
    },
    rpc: async (name: string, args: any) => (fixture.rpcImpl ?? defaultRpc)(name, args),
  },
}));
import { apiSiteProviderKey, assertApiRate, imageGen, readJsonCapped, voice } from "./gateway.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); fixture.row = null; fixture.error = null; fixture.eqCalls = []; fixture.events = []; fixture.rpcImpl = null; });

describe("apiSiteProviderKey", () => {
  it("reads the Supabase pool by provider + status='active' (no is_active column)", async () => {
    fixture.row = { api_key: " pool-key " };
    vi.stubEnv("GROQ_API_KEY", "env-key");
    await expect(apiSiteProviderKey("groq")).resolves.toBe("pool-key");
    expect(fixture.eqCalls).toEqual([["provider", "groq"], ["status", "active"]]);
  });
  it("env is fallback only when the pool has no row / errors", async () => {
    vi.stubEnv("GROQ_API_KEY", " env-key ");
    await expect(apiSiteProviderKey("groq")).resolves.toBe("env-key");
    fixture.error = { message: "boom" };
    await expect(apiSiteProviderKey("groq")).resolves.toBe("env-key");
    vi.stubEnv("GROQ_API_KEY", "");
    await expect(apiSiteProviderKey("groq")).resolves.toBeNull();
  });
});

describe("gateway hardening", () => {
  const key = { id: "k1", user_id: "u1" };
  it("readJsonCapped enforces the byte cap while reading and rejects bad JSON", async () => {
    await expect(readJsonCapped(new Request("http://x", { method: "POST", body: JSON.stringify({ a: "x".repeat(50) }) }), 20))
      .rejects.toMatchObject({ status: 413 });
    await expect(readJsonCapped(new Request("http://x", { method: "POST", body: "not json" })))
      .rejects.toMatchObject({ status: 400 });
    await expect(readJsonCapped(new Request("http://x", { method: "POST", body: '{"ok":true}' })))
      .resolves.toEqual({ ok: true });
  });
  it("in-memory rate bucket caps at 60/min per user", () => {
    const user = `rate-${Math.random()}`;
    for (let i = 0; i < 60; i++) assertApiRate(user);
    expect(() => assertApiRate(user)).toThrowError(expect.objectContaining({ status: 429 }));
  });
  it("imageGen sends the Gemini key as a header and records only after success", async () => {
    fixture.row = { api_key: "gemini-secret" };
    const fetcher = vi.fn(async () => {
      fixture.events.push("fetch:gemini");
      return Response.json({ candidates: [{ content: { parts: [{ inlineData: { data: "abc", mimeType: "image/png" } }] } }] });
    });
    vi.stubGlobal("fetch", fetcher);
    const out = await imageGen(key, { prompt: "a cat" });
    expect(out.data[0].b64_json).toBe("abc");
    const [url, init] = fetcher.mock.calls[0] as any[];
    expect(String(url)).not.toContain("gemini-secret");
    expect(init.headers["x-goog-api-key"]).toBe("gemini-secret");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(fixture.events).toEqual([
      "rpc:check_api_rate_limit_for", "rpc:charge_agent_usage",
      "fetch:gemini", "rpc:record_trial_tokens",
    ]);
  });
  it("record failure after provider success fails closed (503, no result)", async () => {
    fixture.row = { api_key: "gemini-secret" };
    fixture.rpcImpl = async (name: string) => {
      fixture.events.push(`rpc:${name}`);
      if (name === "record_trial_tokens") return { data: null, error: { message: "boom" } };
      return defaultRpc(name);
    };
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({
      candidates: [{ content: { parts: [{ inlineData: { data: "abc", mimeType: "image/png" } }] } }],
    })));
    await expect(imageGen(key, { prompt: "a cat" })).rejects.toMatchObject({ status: 503 });
  });
  it("unconfigured voice provider is refused before any charge", async () => {
    fixture.row = null;
    vi.stubEnv("CARTESIA_API_KEY", "");
    await expect(voice(key, { text: "hello" })).rejects.toMatchObject({ status: 503 });
    expect(fixture.events).toEqual([]);
  });
});
