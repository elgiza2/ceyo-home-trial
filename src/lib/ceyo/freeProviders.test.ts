import { afterEach, describe, expect, it, vi } from "vitest";
import { cerebrasRequest } from "./agentLoop.server";
import type { CerebrasKey } from "@/lib/keys/cerebrasKey";

const sarvam: CerebrasKey = { id: "pool-sarvam", table: "provider_api_keys", api_key: "sk-sarvam", failure_count: 0, provider: "compat", name: "sarvam", url: "https://api.sarvam.ai/v2/chat/completions", models: ["sarvam-105b", "glm5.3-flash", "deepseekv4.1-flash-1214"] };
const meta: CerebrasKey = { id: "env-meta", table: "env", api_key: "mr", failure_count: 0, provider: "compat", name: "meta", url: "https://api.meta.ai/v1/chat/completions", models: ["muse-spark-1.3"] };
const gemini: CerebrasKey = { id: "env-gemini", table: "env", api_key: "g", failure_count: 0, provider: "compat", name: "gemini", url: "https://gemini.test/chat", models: ["g-1", "g-2"] };
const groq: CerebrasKey = { id: "env-groq", table: "env", api_key: "q", failure_count: 0, provider: "compat", name: "groq", url: "https://groq.test/chat", models: ["q-1"] };

afterEach(() => vi.unstubAllGlobals());

describe("free provider failover", () => {
  it("Meta Model API leads: tools + tool_choice sent sanitized, reasoning_effort dropped for Meta, 429 falls through to next provider", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("busy", { status: 429 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const tools = [{ type: "function", function: { name: "show_card", strict: true, parameters: { type: "object", additionalProperties: false, properties: { kind: { type: "string", default: "hotel" } }, required: ["kind"] } } }];
    const res = await cerebrasRequest([meta, gemini], JSON.stringify({ model: "x", messages: [], tools, tool_choice: { type: "function", function: { name: "show_card" } }, stream: true, reasoning_effort: "medium" }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["https://api.meta.ai/v1/chat/completions", "https://gemini.test/chat"]);
    const sent = fetcher.mock.calls.map((c) => JSON.parse(c[1].body));
    expect(sent.map((b) => b.model)).toEqual(["muse-spark-1.3", "g-1"]);
    expect(sent[0].reasoning_effort).toBeUndefined();
    expect(sent[0].tool_choice).toEqual({ type: "function", function: { name: "show_card" } });
    expect(sent[0].tools[0].function.strict).toBeUndefined();
    expect(sent[0].tools[0].function.parameters.additionalProperties).toBeUndefined();
    expect(sent[0].tools[0].function.parameters.properties.kind).toEqual({ type: "string" });
    expect(fetcher.mock.calls[0][1].headers.Authorization).toBe("Bearer mr");
  });
  it("tries each model of a busy provider, then moves to the next provider at once", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("busy", { status: 429 }))
      .mockResolvedValueOnce(new Response("busy", { status: 503 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([gemini, groq], JSON.stringify({ model: "x", messages: [], tools: [], stream: true, stream_options: { include_usage: true } }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["https://gemini.test/chat", "https://gemini.test/chat", "https://groq.test/chat"]);
    const sent = fetcher.mock.calls.map((c) => JSON.parse(c[1].body));
    expect(sent.map((b) => b.model)).toEqual(["g-1", "g-2", "q-1"]);
    // Provider-specific extras and empty tool lists are not sent to the free providers.
    expect(sent[0].stream_options).toBeUndefined();
    expect(sent[0].tools).toBeUndefined();
    expect(fetcher.mock.calls[2][1].headers.Authorization).toBe("Bearer q");
  });
  it("Cerebras 429/402 rotate to Gemini instead of waiting or dying", async () => {
    // 429: jump straight to the different provider, no Retry-After wait.
    const limited = vi.fn()
      .mockResolvedValueOnce(new Response("limit", { status: 429, headers: { "retry-after": "30" } }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", limited);
    const res = await cerebrasRequest(["cb1", "cb2", gemini], JSON.stringify({ model: "qwen-3.8-27b", messages: [] }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(limited.mock.calls.map((c) => c[0])).toEqual(["https://api.cerebras.ai/v1/chat/completions", "https://gemini.test/chat"]);
    expect(JSON.parse(limited.mock.calls[1][1].body).model).toBe("g-1");
    // 402 on every Cerebras key/model still lands on Gemini.
    const dead = vi.fn()
      .mockResolvedValueOnce(new Response("insufficient_quota", { status: 402 }))
      .mockResolvedValueOnce(new Response("insufficient_quota", { status: 402 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", dead);
    const res2 = await cerebrasRequest(["cb1", gemini], JSON.stringify({ model: "qwen-3.8-27b", messages: [] }), new AbortController().signal);
    expect(res2.status).toBe(200);
    expect(dead.mock.calls.at(-1)![0]).toBe("https://gemini.test/chat");
  });
  it("Gemini 429 tries its next model, then the next provider", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("quota", { status: 429 }))
      .mockResolvedValueOnce(new Response("quota", { status: 429 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([gemini, groq], JSON.stringify({ model: "x", messages: [] }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.map((c) => JSON.parse(c[1].body).model)).toEqual(["g-1", "g-2", "q-1"]);
  });
  it("sends tools to Gemini with sanitized schemas", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const tools = [
      { type: "function", function: { name: "web_search", strict: true, parameters: { type: "object", additionalProperties: false, properties: { query: { type: "string", default: "x" } }, required: ["query"] } } },
      { type: "function", function: { name: "ping", parameters: { type: "object", properties: {} } } },
    ];
    await cerebrasRequest([gemini], JSON.stringify({ model: "x", messages: [], tools, stream: true }), new AbortController().signal);
    const sent = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(sent.tools[0].function.strict).toBeUndefined();
    expect(sent.tools[0].function.parameters.additionalProperties).toBeUndefined();
    expect(sent.tools[0].function.parameters.properties.query).toEqual({ type: "string" });
    expect(sent.tools[0].function.parameters.required).toEqual(["query"]);
    expect(Object.keys(sent.tools[1].function.parameters.properties)).toEqual(["_unused"]);
  });
  it("sends Arabic text to sarvam-105b with reasoning none even when the caller asked for medium", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await cerebrasRequest([sarvam], JSON.stringify({ model: "x", messages: [{ role: "user", content: "ازيك يا بوت" }], reasoning_effort: "medium" }), new AbortController().signal);
    const sent = JSON.parse(fetcher.mock.calls[0][1].body);
    expect(sent.model).toBe("sarvam-105b");
    expect(sent.reasoning_effort).toBe("none");
  });
  it("Sarvam 402 skips the rest of the Sarvam chain and falls through at once", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: { code: "insufficient_quota_error", message: "no credits" } }), { status: 402 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([sarvam, meta], JSON.stringify({ model: "x", messages: [{ role: "user", content: "hello" }] }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["https://api.sarvam.ai/v2/chat/completions", "https://api.meta.ai/v1/chat/completions"]);
    expect(JSON.parse(fetcher.mock.calls[0][1].body).model).toBe("sarvam-105b");
  });
  it("Sarvam quota text on 429 also leaves Sarvam instead of trying every model", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("insufficient_quota: credits exhausted", { status: 429 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([sarvam, meta], JSON.stringify({ model: "x", messages: [{ role: "user", content: "hello" }] }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls.at(-1)![0]).toBe("https://api.meta.ai/v1/chat/completions");
  });
  it("does not log the Sarvam key when the provider error body echoes it", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("rejected key sk-sarvam", { status: 401 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await cerebrasRequest([sarvam, meta], JSON.stringify({ model: "x", messages: [{ role: "user", content: "hello" }] }), new AbortController().signal);
    expect(warn.mock.calls.flat().join(" ")).not.toContain("sk-sarvam");
    warn.mockRestore();
  });
  it("skips a provider whose key is rejected", async () => {
    // A rejected key fails every model on that provider, so it moves straight
    // to the next provider instead of retrying the same key per model.
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("bad key", { status: 401 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([gemini, groq], JSON.stringify({ model: "x", messages: [] }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.at(-1)![0]).toBe("https://groq.test/chat");
  });
});

import { AllProvidersDownError, isAllProvidersDown } from "./providerFailover";

describe("all providers down mid-request", () => {
  it("Meta 402 (billing) falls through to Gemini in the same request", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("insufficient_quota", { status: 402 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([meta, gemini], JSON.stringify({ model: "x", messages: [] }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["https://api.meta.ai/v1/chat/completions", "https://gemini.test/chat"]);
  });

  it("network failure on one provider moves to the next without surfacing an error", async () => {
    const fetcher = vi.fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([gemini, groq], JSON.stringify({ model: "x", messages: [] }), new AbortController().signal);
    expect(res.status).toBe(200);
    // Network failure is provider-shaped: Groq answers next, no second
    // Gemini model attempt on the hung provider.
    expect(fetcher.mock.calls.at(-1)![0]).toBe("https://groq.test/chat");
  });

  it("every provider quota-dead raises the retryable all-providers-down result", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("insufficient_quota", { status: 402 }));
    vi.stubGlobal("fetch", fetcher);
    const error = await cerebrasRequest([meta, gemini], JSON.stringify({ model: "x", messages: [] }), new AbortController().signal)
      .catch((e: unknown) => e);
    expect(isAllProvidersDown(error)).toBe(true);
    const down = error as AllProvidersDownError;
    expect(down.retryable).toBe(true);
    expect(down.providersTried).toEqual(["meta", "gemini"]);
    expect(down.lastStatus).toBe(402);
    expect(down.userMessage("اعملي موقع", true)).toContain("هكمّله لوحدي");
  });

  it("Cerebras 400 rotates to the compat fallbacks behind it instead of returning", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("bad tool schema", { status: 400 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest(["cb1", gemini], JSON.stringify({ model: "qwen-3.8-27b", messages: [], tools: [{ type: "function", function: { name: "x" } }], stream: true, max_tokens: 8192 }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.map((c) => c[0])).toEqual(["https://api.cerebras.ai/v1/chat/completions", "https://gemini.test/chat"]);
  });

  it("compat 409 rotates to the next provider instead of returning", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response("conflict", { status: 409 }))
      .mockResolvedValueOnce(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const res = await cerebrasRequest([gemini, groq], JSON.stringify({ model: "x", messages: [], stream: true }), new AbortController().signal);
    expect(res.status).toBe(200);
    expect(fetcher.mock.calls.at(-1)![0]).toBe("https://groq.test/chat");
  });

  it("compat lanes get max_tokens capped at 4096 (Cloudflare/keyless reject 8192)", async () => {
    const cloudflare: CerebrasKey = { id: "env-cloudflare", table: "env", api_key: "cf", failure_count: 0, provider: "compat", name: "cloudflare", url: "https://cf.test/chat", models: ["@cf/meta/llama-3.3-70b-instruct-fp8-fast"] };
    const fetcher = vi.fn().mockResolvedValue(new Response("ok", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await cerebrasRequest([cloudflare], JSON.stringify({ model: "x", messages: [], stream: true, max_tokens: 8192 }), new AbortController().signal);
    expect(JSON.parse(fetcher.mock.calls[0][1].body).max_tokens).toBe(4096);
  });

  it("no configured keys is all-providers-down, not a technical crash", async () => {
    const error = await cerebrasRequest([], "{}", new AbortController().signal).catch((e: unknown) => e);
    expect(isAllProvidersDown(error)).toBe(true);
    expect((error as AllProvidersDownError).providersTried).toEqual([]);
  });
});
