import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlersOf, post, fakeAuth, makeDb, makeQuery } from "./testHelpers";

const { mockAuth, mockGetUsage, mockSubscribeGate } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockGetUsage: vi.fn(),
  mockSubscribeGate: vi.fn(),
}));
vi.mock("@/lib/ceyo/auth.server", () => ({ authenticate: mockAuth }));
vi.mock("@/lib/ceyo/usage.server", () => ({ getUsageStatus: mockGetUsage }));
vi.mock("@/lib/ceyo/subscribeGate.server", () => ({ subscribeGateReply: mockSubscribeGate }));

import { Route } from "./ceyo-chat";

const UUID = "123e4567-e89b-12d3-a456-426614174000";
const call = (body: unknown) => post(Route, body, { url: "https://x/api/ceyo-chat" });

describe("POST /api/ceyo-chat — auth, validation and gating", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(fakeAuth(makeDb(), "user-1"));
    mockGetUsage.mockResolvedValue({ hasAccess: true });
    mockSubscribeGate.mockResolvedValue(new Response("subscribe", { status: 402 }));
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await call({ conversationId: UUID });
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("Unauthorized");
  });

  it("returns 401 when authenticate throws", async () => {
    mockAuth.mockRejectedValue(new Error("auth down"));
    const res = await call({ conversationId: UUID });
    expect(res.status).toBe(401);
  });

  it.each([
    [null],
    [undefined],
    [{}],
    [{ conversationId: "not-a-uuid" }],
    [{ conversationId: "" }],
    [{ conversationId: 123 }],
    [{ conversationId: UUID, timeZone: "x".repeat(65) }],
    [{ conversationId: UUID, timeZone: 5 }],
    [{ timeZone: "Africa/Cairo" }],
  ])("returns 400 for an invalid body: %j", async (body) => {
    const res = await call(body);
    expect(res.status).toBe(400);
    expect(await res.text()).toBe("Invalid conversation");
  });

  it("accepts a valid conversation id with an optional timezone", async () => {
    const db = makeDb({
      conversations: { maybeSingle: null },
    });
    mockAuth.mockResolvedValue(fakeAuth(db, "user-1"));
    const res = await call({ conversationId: UUID, timeZone: "Africa/Cairo" });
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("Not found");
  });

  it("accepts a timezone of exactly 64 chars", async () => {
    const db = makeDb({ conversations: { maybeSingle: null } });
    mockAuth.mockResolvedValue(fakeAuth(db, "user-1"));
    const res = await call({ conversationId: UUID, timeZone: "x".repeat(64) });
    expect(res.status).toBe(404);
  });

  it("returns 404 when the conversation is not the caller's", async () => {
    const db = makeDb({ conversations: { maybeSingle: null } });
    mockAuth.mockResolvedValue(fakeAuth(db, "user-1"));
    const res = await call({ conversationId: UUID });
    expect(res.status).toBe(404);
    expect(mockGetUsage).not.toHaveBeenCalled();
  });

  it("returns the subscribe gate reply when the account has no access", async () => {
    const conv = { id: UUID, bot_id: "bot-1", group_id: null };
    const db = makeDb({ conversations: { maybeSingle: conv } });
    mockAuth.mockResolvedValue(fakeAuth(db, "user-1"));
    mockGetUsage.mockResolvedValue({ hasAccess: false, plan: "free" });
    const res = await call({ conversationId: UUID });
    expect(res.status).toBe(402);
    expect(await res.text()).toBe("subscribe");
    expect(mockSubscribeGate).toHaveBeenCalledWith(db, "user-1", conv, { hasAccess: false, plan: "free" }, undefined);
  });

  it("returns a terminal SSE error when usage cannot be checked", async () => {
    const conv = { id: UUID, bot_id: "bot-1", group_id: null };
    const db = makeDb({ conversations: { maybeSingle: conv } });
    mockAuth.mockResolvedValue(fakeAuth(db, "user-1"));
    mockGetUsage.mockRejectedValue(new Error("Could not check usage"));
    const res = await call({ conversationId: UUID });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/event-stream");
    const text = await res.text();
    expect(text).toContain('"type":"session.error"');
    expect(text).toContain('"code":"usage_unavailable"');
    // The client gets a plain generic message; the internal error detail
    // stays in the server log (chatDiag) and must never leak into the SSE.
    expect(text).toContain("Something went wrong on my side. Your message is saved; please try again in a moment.");
    expect(text).not.toContain("Could not check usage");
    expect(text).toContain('"type":"session.status_idle"');
    expect(text).toContain('"stop_reason":{"type":"error"}');
  });

  it("uses a generic message when the usage error is not an Error", async () => {
    const conv = { id: UUID, bot_id: "bot-1", group_id: null };
    const db = makeDb({ conversations: { maybeSingle: conv } });
    mockAuth.mockResolvedValue(fakeAuth(db, "user-1"));
    mockGetUsage.mockRejectedValue("string failure");
    const res = await call({ conversationId: UUID });
    const text = await res.text();
    expect(text).toContain('"code":"usage_unavailable"');
    expect(text).toContain("Something went wrong on my side.");
    expect(text).not.toContain("string failure");
  });
});
