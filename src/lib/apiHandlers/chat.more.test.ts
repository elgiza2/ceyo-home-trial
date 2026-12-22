// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  streamChat: vi.fn(),
  streamResearch: vi.fn(),
}));
vi.mock("../api/apiGuard", () => ({
  guardApiRequest: (...args: unknown[]) => mocks.guard(...args),
  guardResponse: (result: { status: number; error?: string }, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify({ error: result.error ?? "Unauthorized" }), { status: result.status, headers }),
}));
vi.mock("../api/authenticateRequest", () => ({
  apiHeaders: () => ({ "Content-Type": "application/json" }),
}));
vi.mock("../chat/proxyCore", () => ({
  streamChatProxy: (...args: unknown[]) => mocks.streamChat(...args),
}));
vi.mock("../research/deepResearchCore", () => ({
  streamDeepResearch: (...args: unknown[]) => mocks.streamResearch(...args),
}));

vi.mock("@/lib/ceyo/usage.server", () => ({
  chargeUsage: vi.fn().mockResolvedValue(undefined),
  recordDailyTokens: vi.fn().mockResolvedValue(undefined),
}));
import handler from "./chat";

const post = (url: string, body?: unknown) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.guard.mockResolvedValue({ ok: true, status: 200, userId: "u1" });
  mocks.streamChat.mockResolvedValue(new Response("chat-stream"));
  mocks.streamResearch.mockResolvedValue(new Response("research-stream"));
});

describe("chat handler routing", () => {
  it.each([
    ["https://web.ceyo.si/api/chat", "chat-stream"],
    ["https://web.ceyo.si/api/chat?route=chat", "chat-stream"],
    ["https://web.ceyo.si/api/chat?route=other", "chat-stream"],
    ["https://web.ceyo.si/api/ceyo-chat", "chat-stream"],
  ])("routes %s to the chat proxy", async (url, expected) => {
    const res = await handler(post(url, { messages: [] }));
    expect(await res.text()).toBe(expected);
    expect(mocks.streamResearch).not.toHaveBeenCalled();
  });

  it.each([
    ["https://web.ceyo.si/api/deep-research"],
    ["https://web.ceyo.si/api/chat?route=deep-research"],
    ["https://web.ceyo.si/api/chat?route=deep-research&x=1"],
    ["https://web.ceyo.si/api/x/deep-research"],
  ])("routes %s to deep research", async (url) => {
    const res = await handler(post(url, { query: "q" }));
    expect(await res.text()).toBe("research-stream");
    expect(mocks.streamChat).not.toHaveBeenCalled();
    expect(mocks.guard).toHaveBeenCalledWith(expect.any(Request), "deep-research");
  });

  it("answers OPTIONS with an empty 204 for deep-research and 200 ok for chat", async () => {
    const deep = await handler(new Request("https://web.ceyo.si/api/deep-research", { method: "OPTIONS" }));
    expect(deep.status).toBe(204);
    expect(await deep.text()).toBe("");
    const chat = await handler(new Request("https://web.ceyo.si/api/chat", { method: "OPTIONS" }));
    expect(chat.status).toBe(200);
    expect(await chat.text()).toBe("ok");
  });

  it("rejects PUT and DELETE with 405 on both routes", async () => {
    for (const method of ["PUT", "DELETE", "PATCH"]) {
      expect((await handler(new Request("https://web.ceyo.si/api/chat", { method }))).status).toBe(405);
      expect((await handler(new Request("https://web.ceyo.si/api/deep-research", { method }))).status).toBe(405);
    }
  });

  it("guards deep-research with its own scope", async () => {
    await handler(post("https://web.ceyo.si/api/deep-research", { query: "q" }));
    expect(mocks.guard).toHaveBeenCalledWith(expect.any(Request), "deep-research");
    await handler(post("https://web.ceyo.si/api/chat", { messages: [] }));
    expect(mocks.guard).toHaveBeenCalledWith(expect.any(Request), "chat");
  });

  it("passes the raw request to deep research and headers to the chat proxy", async () => {
    await handler(post("https://web.ceyo.si/api/deep-research", { query: "q" }));
    expect(mocks.streamResearch).toHaveBeenCalledWith({ query: "q" }, expect.any(Request));
    await handler(post("https://web.ceyo.si/api/chat", { messages: [] }));
    expect(mocks.streamChat).toHaveBeenCalledWith({ messages: [] }, { "Content-Type": "application/json" });
  });

  it("uses an empty object for deep-research when the body is not JSON", async () => {
    await handler(post("https://web.ceyo.si/api/deep-research"));
    expect(mocks.streamResearch).toHaveBeenCalledWith({}, expect.any(Request));
  });
});
