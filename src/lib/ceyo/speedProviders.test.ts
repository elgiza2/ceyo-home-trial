import { afterEach, describe, expect, it, vi } from "vitest";
import { cerebrasRequest } from "./agentLoop.server";
import { cooldownMsForStatus, providerAttemptTimeoutMs, providerFetchTimeoutMs } from "./providerFailover";
import { getFreeProviderKeys, type CerebrasKey } from "../keys/cerebrasKey";
import { providerTier } from "../models/modelRouter";

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("provider speed order", () => {
  it("fastest healthy lanes lead after Meta; keyless stays last", () => {
    expect(providerTier("meta")).toBeLessThan(providerTier("groq"));
    expect(providerTier("groq")).toBeLessThan(providerTier("gemini"));
    expect(providerTier("gemini")).toBeLessThan(providerTier("cerebras"));
    expect(providerTier("cerebras")).toBeLessThan(providerTier("coarena"));
    expect(providerTier("megsy")).toBeLessThan(providerTier("kilo"));
    expect(providerTier("pollinations")).toBeGreaterThan(providerTier("llm7"));
  });
});

describe("first-byte budgets", () => {
  it("streaming attempts are tight, non-streaming keeps the long ceiling", () => {
    expect(providerFetchTimeoutMs("groq", true)).toBe(20_000);
    expect(providerFetchTimeoutMs("gemini", true)).toBe(20_000);
    expect(providerFetchTimeoutMs("cerebras", true)).toBe(20_000);
    expect(providerFetchTimeoutMs("meta", true)).toBe(25_000);
    expect(providerFetchTimeoutMs("pollinations", true)).toBe(25_000);
    expect(providerFetchTimeoutMs("openrouter", true)).toBe(20_000);
    expect(providerFetchTimeoutMs("groq", false)).toBe(60_000);
    expect(providerFetchTimeoutMs("unknown-lane", true)).toBe(20_000);
  });

  it("a large pool cannot shrink a healthy attempt to 8s or poison it as a 5xx", () => {
    expect(providerAttemptTimeoutMs("groq", true, 240_000, 29)).toBe(15_000);
    expect(providerAttemptTimeoutMs("meta", true, 240_000, 29)).toBe(18_750);
    expect(providerAttemptTimeoutMs("meta", true, 10_000, 29)).toBe(10_000);
    expect(providerAttemptTimeoutMs("groq", false, 240_000, 29)).toBe(30_000);
    expect(cooldownMsForStatus(408, 1, undefined, () => 0.5)).toBe(5_000);
  });

  it("a 5xx rotates to the next provider instead of trying its next model", async () => {
    const gemini: CerebrasKey = { id: "env-gemini", table: "env", api_key: "g", failure_count: 0, provider: "compat", name: "gemini", url: "https://gemini.test/chat", models: ["g-1", "g-2"] };
    const groq: CerebrasKey = { id: "env-groq", table: "env", api_key: "q", failure_count: 0, provider: "compat", name: "groq", url: "https://groq.test/chat", models: ["q-1"] };
    const fetcher = vi.fn(async (url: string) =>
      url.includes("gemini")
        ? new Response("boom", { status: 503 })
        : new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([gemini, groq], JSON.stringify({ model: "x", messages: [], stream: true }), new AbortController().signal);
    expect(res.ok).toBe(true);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["https://gemini.test/chat", "https://groq.test/chat"]);
  });
});

describe("megsy placeholder provider", () => {
  it("is inactive without MEGSY_API_BASE even when a key exists", async () => {
    vi.stubEnv("MEGSY_API_KEY", "megsy-key");
    vi.stubEnv("MEGSY_API_BASE", "");
    vi.stubEnv("CEYO_DISABLE_KEYLESS", "1");
    const keys = await getFreeProviderKeys(null);
    expect(keys.find((k) => k.name === "megsy")).toBeUndefined();
  });

  it("activates with base + key and honours MEGSY_MODELS", async () => {
    vi.stubEnv("MEGSY_API_KEY", "megsy-key");
    vi.stubEnv("MEGSY_API_BASE", "https://api.megsy.example/v1/");
    vi.stubEnv("MEGSY_MODELS", "megsy-fast, megsy-pro");
    vi.stubEnv("CEYO_DISABLE_KEYLESS", "1");
    const keys = await getFreeProviderKeys(null);
    const megsy = keys.find((k) => k.name === "megsy");
    expect(megsy).toMatchObject({
      provider: "compat",
      url: "https://api.megsy.example/v1/chat/completions",
      models: ["megsy-fast", "megsy-pro"],
    });
  });

  it("accepts a full chat-completions URL as the base", async () => {
    vi.stubEnv("MEGSY_API_KEY", "megsy-key");
    vi.stubEnv("MEGSY_API_BASE", "https://api.megsy.example/v1/chat/completions");
    vi.stubEnv("CEYO_DISABLE_KEYLESS", "1");
    const keys = await getFreeProviderKeys(null);
    expect(keys.find((k) => k.name === "megsy")?.url).toBe("https://api.megsy.example/v1/chat/completions");
  });
});
