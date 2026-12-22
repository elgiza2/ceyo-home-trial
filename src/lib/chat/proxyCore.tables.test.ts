import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Model routing + the chat proxy's request validation and provider fallback. */

const cerebras = vi.hoisted(() => ({
  keys: [] as Array<Record<string, unknown>>,
  used: [] as unknown[],
  failed: [] as unknown[],
}));
const abliteration = vi.hoisted(() => ({
  keys: [] as Array<Record<string, unknown>>,
  used: [] as unknown[],
  failed: [] as unknown[],
}));
vi.mock("../keys/cerebrasKey", () => ({
  CEREBRAS_BASE: "https://api.cerebras.ai/v1",
  CEREBRAS_MODELS: { text: "qwen-3.8-27b", vision: "qwen-3.8-27b" },
  COARENA_MODEL: "gpt-6-luna",
  COARENA_URL: "https://coarena.ai/api/v1/chat/completions",
  getCerebrasKeys: async () => cerebras.keys,
  markCerebrasFailure: async (...args: unknown[]) => { cerebras.failed.push(args); },
  markCerebrasUse: async (...args: unknown[]) => { cerebras.used.push(args); },
}));
vi.mock("../keys/abliterationKey.server", () => ({
  getAbliterationKeys: async () => abliteration.keys,
  markAbliterationFailure: async (...args: unknown[]) => { abliteration.failed.push(args); },
  markAbliterationUse: async (...args: unknown[]) => { abliteration.used.push(args); },
}));

import { PROXY_MODELS, resolveUpstreamModel, streamChatProxy, type ChatProxyPayload } from "./proxyCore";

const userMsg = (content = "hello") => ({ role: "user" as const, content });
const fetchCalls: Array<{ url: string; init: Record<string, unknown> }> = [];

function upstream(bodyText: string, status = 200) {
  return new Response(bodyText, { status, headers: { "content-type": "text/event-stream" } });
}

beforeEach(() => {
  cerebras.keys = [];
  abliteration.keys = [];
  cerebras.used = [];
  cerebras.failed = [];
  abliteration.used = [];
  abliteration.failed = [];
  fetchCalls.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: Record<string, unknown>) => {
      fetchCalls.push({ url, init });
      return upstream("data: hello\n\n");
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("resolveUpstreamModel", () => {
  it.each([
    ["abliterated-model", undefined, "abliterated-model"],
    ["abliterated-model-large", undefined, "abliterated-model-large"],
    ["abliterated-model-large-v2", undefined, "abliterated-model-large-v2"],
    ["  abliterated-model  ", undefined, "abliterated-model"],
  ])("passes an upstream id through: %s", (requested, lane, expected) => {
    expect(resolveUpstreamModel(requested as string, lane as never)).toBe(expected);
  });
  it.each([
    ["kimi-k3", "fast", "abliterated-model"],
    ["anything", "fast", "abliterated-model"],
    [undefined, "fast", "abliterated-model"],
    ["", "fast", "abliterated-model"],
    ["gpt-4o", undefined, "abliterated-model"],
    ["maximum", undefined, "abliterated-model"],
    ["reasoning", undefined, "abliterated-model"],
    ["professional", undefined, "abliterated-model"],
  ])("resolveUpstreamModel(%s, %s) = fast model", (requested, lane, expected) => {
    expect(resolveUpstreamModel(requested as string | undefined, lane as never)).toBe(expected);
  });
  it.each([
    ["max", undefined],
    ["ultra", undefined],
    ["opus", undefined],
    ["large", undefined],
    ["v2", undefined],
    ["my-max-model", undefined],
    ["ULTRA", undefined],
    ["model v2", undefined],
    ["gpt-max", undefined],
  ])("resolveUpstreamModel(%s) = large model", (requested) => {
    expect(resolveUpstreamModel(requested as string)).toBe("abliterated-model-large-v2");
  });
  it.each([
    ["pro", undefined],
    ["thinking", undefined],
    ["reason", undefined],
    ["gpt-4o-pro", undefined],
    ["Pro", undefined],
    ["thinking-model", undefined],
  ])("resolveUpstreamModel(%s) = standard model", (requested) => {
    expect(resolveUpstreamModel(requested as string)).toBe("abliterated-model-large");
  });
  it("a fast lane wins over a heavy-looking id that is not an upstream id", () => {
    expect(resolveUpstreamModel("ultra", "fast")).toBe("abliterated-model");
  });
  it("PROXY_MODELS has the three lanes", () => {
    expect(PROXY_MODELS).toEqual({
      fast: "abliterated-model",
      standard: "abliterated-model-large",
      large: "abliterated-model-large-v2",
    });
  });
});

describe("streamChatProxy — validation", () => {
  it.each([
    [{}, "empty payload"],
    [{ messages: [] }, "empty messages"],
    [{ messages: undefined }, "missing messages"],
    [{ messages: "hello" }, "non-array messages"],
    [{ messages: [{ role: "user" }] }, "missing content"],
    [{ messages: [{ role: "tool", content: "x" }] }, "bad role"],
    [{ messages: [{ role: "user", content: 42 }] }, "numeric content"],
    [{ messages: Array.from({ length: 81 }, () => userMsg()) }, "81 messages"],
  ])("returns 400 for %s", async (payload) => {
    const res = await streamChatProxy(payload as ChatProxyPayload, {});
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "A valid messages array is required" });
    expect(fetchCalls).toHaveLength(0);
  });

  it("accepts array content (image parts)", async () => {
    const res = await streamChatProxy(
      { messages: [{ role: "user", content: [{ type: "image_url", image_url: { url: "https://x/y.png" } }] }] },
      {},
    );
    expect(res.status).toBe(503); // no keys configured in this test
  });
  it("accepts exactly 80 messages", async () => {
    abliteration.keys = [{ id: "k1", api_key: "key-1", failure_count: 0 }];
    const res = await streamChatProxy(
      { messages: Array.from({ length: 80 }, () => userMsg()) },
      {},
    );
    expect(res.status).toBe(200);
  });
});

describe("streamChatProxy — no keys", () => {
  it("returns 503 when neither pool has a key", async () => {
    const res = await streamChatProxy({ messages: [userMsg()] }, { "x-test": "1" });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "Chat provider not configured" });
    expect(fetchCalls).toHaveLength(0);
  });
  it("passes caller headers through on the error response", async () => {
    const res = await streamChatProxy({ messages: [userMsg()] }, { "x-test": "1" });
    expect(res.headers.get("x-test")).toBe("1");
    expect(res.headers.get("content-type")).toContain("application/json");
  });
});

describe("streamChatProxy — Cerebras fast path", () => {
  beforeEach(() => {
    cerebras.keys = [{ id: "c1", table: "provider_api_keys", api_key: "cb-key", failure_count: 0 }];
  });
  it("streams from Cerebras and marks the key used", async () => {
    const res = await streamChatProxy({ messages: [userMsg()] }, {});
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    expect(res.headers.get("x-model-used")).toBe("qwen-3.8-27b");
    expect(await res.text()).toBe("data: hello\n\n");
    expect(cerebras.used).toHaveLength(1);
    expect(fetchCalls[0].url).toBe("https://api.cerebras.ai/v1/chat/completions");
  });
  it("sends a system message first, then the user messages", async () => {
    await streamChatProxy({ messages: [userMsg("hi"), userMsg("again")] }, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[1].content).toBe("hi");
    expect(body.messages[2].content).toBe("again");
    expect(body.stream).toBe(true);
    expect(body.temperature).toBe(0.7);
  });
  it("clamps maxTokens into 512..8192 for Cerebras", async () => {
    await streamChatProxy({ messages: [userMsg()], maxTokens: 10 }, {});
    expect(JSON.parse((fetchCalls[0].init as { body: string }).body).max_completion_tokens).toBe(512);
    await streamChatProxy({ messages: [userMsg()], maxTokens: 100000 }, {});
    expect(JSON.parse((fetchCalls[1].init as { body: string }).body).max_completion_tokens).toBe(8192);
    await streamChatProxy({ messages: [userMsg()], maxTokens: 4000 }, {});
    expect(JSON.parse((fetchCalls[2].init as { body: string }).body).max_completion_tokens).toBe(4000);
  });
  it("adds the escalation routing to the system prompt on the fast lane", async () => {
    await streamChatProxy({ messages: [userMsg()], lane: "fast" }, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.messages[0].content).toContain("[[MEGSY_ESCALATE_TO_FULL_CHAT]]");
  });
  it("does not add escalation routing when force is true", async () => {
    await streamChatProxy({ messages: [userMsg()], lane: "fast", force: true } as ChatProxyPayload, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.messages[0].content).not.toContain("[[MEGSY_ESCALATE_TO_FULL_CHAT]]");
  });
  it("appends a custom system prompt", async () => {
    await streamChatProxy({ messages: [userMsg()], customSystem: "Be extra concise." }, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.messages[0].content).toContain("Be extra concise.");
  });
  it("keeps only the last 40 messages", async () => {
    await streamChatProxy({ messages: Array.from({ length: 50 }, (_, i) => userMsg(`m${i}`)) }, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.messages).toHaveLength(41); // system + 40
    expect(body.messages[1].content).toBe("m10");
    expect(body.messages[40].content).toBe("m49");
  });
  it("a 400 from Cerebras falls through to the abliteration pool", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("bad request", { status: 400 })),
    );
    const res = await streamChatProxy({ messages: [userMsg()] }, {});
    expect(res.status).toBe(503); // abliteration pool is empty here
    expect(cerebras.failed).toHaveLength(1);
  });
  it("a 429 from Cerebras falls through and records the failure", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("slow down", { status: 429 })),
    );
    const res = await streamChatProxy({ messages: [userMsg()] }, {});
    expect(res.status).toBe(503);
    expect((cerebras.failed[0] as unknown[])[1]).toBe(429);
    expect((cerebras.failed[0] as unknown[])[0]).toEqual(
      expect.objectContaining({ id: "c1" }),
    );
  });
});

describe("streamChatProxy — abliteration fallback", () => {
  beforeEach(() => {
    abliteration.keys = [{ id: "a1", table: "abliteration_keys", api_key: "ab-key", failure_count: 0 }];
  });
  it("streams from abliteration when Cerebras has no keys", async () => {
    const res = await streamChatProxy({ messages: [userMsg()], model: "ultra" }, {});
    expect(res.status).toBe(200);
    expect(res.headers.get("x-model-used")).toBe("abliterated-model-large-v2");
    expect(fetchCalls[0].url).toBe("https://api.abliteration.ai/v1/chat/completions");
    expect(abliteration.used).toHaveLength(1);
  });
  it("clamps max_tokens into 512..8192 for abliteration", async () => {
    await streamChatProxy({ messages: [userMsg()], maxTokens: 999999 }, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.max_tokens).toBe(8192);
    expect(body.include_reasoning).toBe(true);
  });
  it("thinking=false turns off reasoning", async () => {
    await streamChatProxy({ messages: [userMsg()], thinking: false }, {});
    const body = JSON.parse((fetchCalls[0].init as { body: string }).body);
    expect(body.include_reasoning).toBe(false);
  });
  it("a 400 from abliteration returns 502 with the upstream detail", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("model_not_found", { status: 400 })));
    const res = await streamChatProxy({ messages: [userMsg()] }, {});
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "model_not_found" });
  });
  it("a thrown fetch returns 502 with the error message", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    const res = await streamChatProxy({ messages: [userMsg()] }, {});
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "network down" });
  });
  it("records a credit failure as 402", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("insufficient_credits", { status: 402 })),
    );
    await streamChatProxy({ messages: [userMsg()] }, {});
    expect((abliteration.failed[0] as unknown[])[1]).toBe(402);
    expect((abliteration.failed[0] as unknown[])[0]).toEqual(
      expect.objectContaining({ id: "a1" }),
    );
  });
});
