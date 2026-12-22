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

beforeEach(() => {
  vi.clearAllMocks();
  mocks.guard.mockResolvedValue({ ok: true, status: 200, userId: "u1" });
  mocks.streamChat.mockResolvedValue(new Response("chat-stream"));
  mocks.streamResearch.mockResolvedValue(new Response("research-stream"));
});

const post = (url: string, body?: unknown) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

describe("chat handler", () => {
  it("answers OPTIONS with 200 for chat and 204 for deep-research", async () => {
    expect((await handler(new Request("https://web.ceyo.si/api/chat", { method: "OPTIONS" }))).status).toBe(200);
    expect((await handler(new Request("https://web.ceyo.si/api/chat?route=deep-research", { method: "OPTIONS" }))).status).toBe(204);
  });

  it("rejects non-POST methods", async () => {
    const res = await handler(new Request("https://web.ceyo.si/api/chat", { method: "GET" }));
    expect(res.status).toBe(405);
    expect(await res.json()).toEqual({ error: "Method not allowed" });
  });

  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    const res = await handler(post("https://web.ceyo.si/api/chat", { messages: [] }));
    expect(res.status).toBe(401);
    expect(mocks.streamChat).not.toHaveBeenCalled();
    expect(mocks.guard).toHaveBeenCalledWith(expect.any(Request), "chat");
  });

  it("streams the chat proxy with the parsed payload", async () => {
    const res = await handler(post("https://web.ceyo.si/api/chat", { messages: [{ role: "user", content: "hi" }] }));
    expect(await res.text()).toBe("chat-stream");
    expect(mocks.streamChat).toHaveBeenCalledWith({ messages: [{ role: "user", content: "hi" }] }, { "Content-Type": "application/json" });
  });

  it("uses an empty payload when the body is not JSON", async () => {
    await handler(post("https://web.ceyo.si/api/chat"));
    expect(mocks.streamChat).toHaveBeenCalledWith({}, expect.anything());
  });

  it("routes deep-research by path and by query", async () => {
    await handler(post("https://web.ceyo.si/api/deep-research", { query: "gold" }));
    expect(mocks.streamResearch).toHaveBeenCalledWith({ query: "gold" }, expect.any(Request));
    expect(mocks.guard).toHaveBeenCalledWith(expect.any(Request), "deep-research");
    vi.clearAllMocks();
    mocks.guard.mockResolvedValue({ ok: true, status: 200, userId: "u1" });
    await handler(post("https://web.ceyo.si/api/chat?route=deep-research", { query: "x" }));
    expect(mocks.streamResearch).toHaveBeenCalledTimes(1);
    expect(mocks.streamChat).not.toHaveBeenCalled();
  });

  it("returns the guard response for deep-research too", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 429, error: "Too many requests" });
    const res = await handler(post("https://web.ceyo.si/api/deep-research", {}));
    expect(res.status).toBe(429);
    expect(mocks.streamResearch).not.toHaveBeenCalled();
  });
});
