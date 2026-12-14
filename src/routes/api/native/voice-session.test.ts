import { describe, expect, it, vi, beforeEach } from "vitest";
import { post, get, fakeAuth, makeDb } from "../testHelpers";

const BOT = "123e4567-e89b-12d3-a456-426614174001";
const CONV = "123e4567-e89b-12d3-a456-426614174002";
const USER = "123e4567-e89b-12d3-a456-426614174003";
const SESSION = "123e4567-e89b-12d3-a456-426614174004";

const { mockAuth, mockUsage, mockCallLang, mockCreds, mockToken, mockCatalogue } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockUsage: { checkUsageAvailable: vi.fn(), usageFailure: vi.fn() },
  mockCallLang: vi.fn(),
  mockCreds: { requireLivekitCredentialsAsync: vi.fn(), LIVEKIT_NOT_CONFIGURED: "LiveKit is not configured" },
  mockToken: {
    mintLivekitCallToken: vi.fn(),
    callRoomName: (userId: string, callId: string) => `ceyo-call-${userId.slice(0, 8)}-${callId.slice(0, 8)}`,
    countActiveCallRooms: vi.fn(),
    deleteCallRoom: vi.fn(),
  },
  mockCatalogue: { resolveCallVoice: vi.fn() },
}));
vi.mock("@/lib/ceyo/auth.server", () => ({ authenticate: mockAuth }));
vi.mock("@/lib/ceyo/usage.server", () => mockUsage);
vi.mock("@/lib/calls/callLanguage.server", () => ({ callLanguage: mockCallLang }));
vi.mock("@/lib/livekit/credentials.server", () => mockCreds);
vi.mock("@/lib/livekit/token.server", () => mockToken);
vi.mock("@/lib/livekit/catalogue", () => mockCatalogue);

import { Route as StartRoute } from "./voice-session";
import { Route as EndRoute } from "./voice-session.end";
import { Route as ActivityRoute } from "./agent-activity";

const start = (body: unknown) => post(StartRoute, body, { url: "https://x/api/native/voice-session" });
const end = (body: unknown) => post(EndRoute, body, { url: "https://x/api/native/voice-session/end" });

function dbWith(over: Record<string, unknown> = {}) {
  return makeDb({
    profiles: { data: { primary_bot_id: BOT } },
    bots: { data: { id: BOT, name: "Sam", look: { color: "ocean", voiceSettings: { voice: "Not set", language: "Auto" } } } },
    conversations: { data: { id: CONV, bot_id: BOT, group_id: null } },
    agent_jobs: { data: [
      { id: "job-1", bot_id: BOT, conversation_id: CONV, status: "running", updated_at: "2026-12-14T09:00:00Z" },
      { id: "job-2", bot_id: BOT, conversation_id: CONV, status: "completed", updated_at: "2026-12-14T08:00:00Z" },
    ] },
    ...over,
  } as never);
}

describe("Native API v1 voice session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuth.mockResolvedValue(fakeAuth(dbWith(), USER));
    mockUsage.checkUsageAvailable.mockResolvedValue(undefined);
    mockCallLang.mockImplementation(async (_db: unknown, _uid: string, lang: string) => lang || "en");
    mockCreds.requireLivekitCredentialsAsync.mockResolvedValue({ url: "wss://lk", apiKey: "k", apiSecret: "s" });
    mockToken.mintLivekitCallToken.mockImplementation(async (_creds: unknown, opts: { room: string }) =>
      ({ token: "lk-token", url: "wss://lk", room: opts.room }));
    mockToken.countActiveCallRooms.mockResolvedValue(0);
    mockToken.deleteCallRoom.mockResolvedValue(true);
    mockCatalogue.resolveCallVoice.mockReturnValue({ voiceId: "maryam-id", ttsModel: "cartesia/sonic-3.6", language: "ar" });
  });

  it("starts from the primary bot with the versioned typed shape", async () => {
    const res = await start({ client: { platform: "android", appVersion: "1.0" } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      version: 1, token: "lk-token", livekitUrl: "wss://lk",
      conversationId: CONV, groupId: null, language: "ar", maxSeconds: 1800,
      bot: { id: BOT, name: "Sam", avatar: { color: "ocean", imageUrl: null } },
    });
    expect(body.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.room).toBe(`ceyo-call-${USER.slice(0, 8)}-${body.sessionId.slice(0, 8)}`);
    expect(Date.parse(body.expiresAt)).toBeGreaterThan(Date.now());
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("explicit botId wins over the primary bot (no forced primary)", async () => {
    const res = await start({ botId: BOT, conversationId: CONV });
    expect(res.status).toBe(200);
    const [, opts] = mockToken.mintLivekitCallToken.mock.calls[0];
    expect(opts.metadata).toMatchObject({ v: 2, userId: USER, botId: BOT, conversationId: CONV, agentPrompt: "" });
  });

  it("401 unauthorized with stable code", async () => {
    mockAuth.mockResolvedValue(null);
    const res = await start({});
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ version: 1, error: { code: "unauthorized", message: "Please sign in" } });
  });

  it("400 invalid_request for unknown fields / bad client", async () => {
    for (const body of [{ persona: "evil" }, { client: { platform: "ios" } }, null]) {
      const res = await start(body);
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("invalid_request");
    }
    expect(mockToken.mintLivekitCallToken).not.toHaveBeenCalled();
  });

  it("409 primary_bot_missing / already_in_call codes", async () => {
    mockAuth.mockResolvedValue(fakeAuth(dbWith({ profiles: { data: { primary_bot_id: null } } }), USER));
    let res = await start({});
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("primary_bot_missing");
    mockAuth.mockResolvedValue(fakeAuth(dbWith(), USER));
    mockToken.countActiveCallRooms.mockResolvedValue(1);
    res = await start({});
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("already_in_call");
  });

  it("end deletes the owned room and is idempotent-shaped", async () => {
    const room = `ceyo-call-${USER.slice(0, 8)}-${SESSION.slice(0, 8)}`;
    const res = await end({ sessionId: SESSION, room, state: "ended", durationSeconds: 42 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ version: 1, sessionId: SESSION, state: "ended", roomClosed: true });
    expect(mockToken.deleteCallRoom).toHaveBeenCalledWith(expect.anything(), room);
  });

  it("end refuses a room that is not the caller's session", async () => {
    const res = await end({ sessionId: SESSION, room: "ceyo-call-deadbeef-123e4567", state: "ended" });
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("session_not_owned");
    expect(mockToken.deleteCallRoom).not.toHaveBeenCalled();
  });

  it("agent-activity reports working + recent from agent_jobs", async () => {
    const res = await get(ActivityRoute, "https://x/api/native/agent-activity");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.version).toBe(1);
    expect(body.working).toBe(true);
    expect(body.jobs).toEqual([{ id: "job-1", botId: BOT, conversationId: CONV, status: "running", updatedAt: "2026-12-14T09:00:00Z" }]);
    expect(body.recent).toEqual([{ id: "job-2", botId: BOT, conversationId: CONV, status: "completed", updatedAt: "2026-12-14T08:00:00Z" }]);
  });
});
