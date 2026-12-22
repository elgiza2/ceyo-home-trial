import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlersOf, makeQuery } from "../testHelpers";

const { mockSecret, mockSame, mockHostedSecret, mockConfig, mockAdmin, mockSystem, mockLoop, mockShouldAnswer, mockFixedReply } = vi.hoisted(() => ({
  mockSecret: vi.fn(),
  mockSame: vi.fn(),
  mockHostedSecret: vi.fn(),
  mockConfig: { safeParse: vi.fn() },
  mockAdmin: { from: vi.fn() },
  mockSystem: vi.fn(),
  mockLoop: vi.fn(),
  mockShouldAnswer: vi.fn(),
  mockFixedReply: vi.fn(),
}));
vi.mock("@/lib/ceyo/runtimeCredentials.server", () => ({ schedulerSecret: mockSecret }));
vi.mock("@/lib/ceyo/routineHook", () => ({ sameSignature: mockSame }));
vi.mock("@/lib/ceyo/telegramHosting", () => ({
  hostedBotSecret: mockHostedSecret,
  hostedBotConfig: mockConfig,
  HOSTED_BOT_MIME: "application/x-ceyo-hosted-bot",
  HOSTED_BOT_MAX_STEPS: 12,
  HOSTED_BOT_DISABLED_TOOLS: new Set(["run_code", "browser", "find_tools", "remember", "list_memories"]),
  HOSTED_BOT_AI_REPLIES_PER_CHAT_HOUR: 30,
  hostedBotSystemPrompt: mockSystem,
  shouldAnswer: mockShouldAnswer,
  fixedReply: mockFixedReply,
}));
vi.mock("@/lib/ceyo/agentLoop.server", () => ({ runAgentLoop: mockLoop }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: mockAdmin }));

import { Route } from "./tg-bot.$docId";

const POST = handlersOf(Route).POST;
const UUID = "123e4567-e89b-12d3-a456-426614174000";

describe("POST /api/public/tg-bot/$docId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSecret.mockResolvedValue("cron-secret");
    mockHostedSecret.mockResolvedValue("bot-secret-hash");
    mockSame.mockImplementation((a: string, b: string) => a === b);
    mockConfig.safeParse.mockReturnValue({ success: false });
    mockShouldAnswer.mockReturnValue(false);
    mockFixedReply.mockReturnValue(null);
    mockSystem.mockReturnValue("SYS-PROMPT");
    mockLoop.mockResolvedValue("loop reply");
    mockAdmin.from.mockImplementation((table: string) => {
      if (table === "agent_documents") return makeQuery({ maybeSingle: null });
      return makeQuery({});
    });
  });

  const withParams = (docId: string, update: unknown, sig = "bot-secret-hash") => {
    // The route handler reads params.docId; post() passes empty params, so
    // call the handler directly with the route params.
    const body = update === undefined ? undefined : JSON.stringify(update);
    return POST({
      params: { docId },
      request: new Request(`https://x/api/public/tg-bot/${docId}`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-telegram-bot-api-secret-token": sig },
        body,
      }),
    });
  };

  it("returns 404 when no scheduler secret is configured", async () => {
    mockSecret.mockResolvedValue(null);
    const res = await withParams(UUID, { update_id: 1 });
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("Not found");
  });

  it.each([["not-a-uuid"], ["123"], [""]])("returns 404 for a non-UUID doc id: %s", async (id) => {
    const res = await withParams(id, { update_id: 1 });
    expect(res.status).toBe(404);
    expect(mockHostedSecret).not.toHaveBeenCalled();
  });

  it("returns 401 when the Telegram secret token does not match", async () => {
    mockSame.mockReturnValue(false);
    const res = await withParams(UUID, { update_id: 1 }, "wrong-token");
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("Unauthorized");
    expect(mockAdmin.from).not.toHaveBeenCalled();
  });

  it("derives the expected secret from the scheduler secret and doc id", async () => {
    await withParams(UUID, null);
    expect(mockHostedSecret).toHaveBeenCalledWith("cron-secret", UUID);
    expect(mockSame).toHaveBeenCalledWith("bot-secret-hash", "bot-secret-hash");
  });

  it("answers ok:true for a missing update body", async () => {
    const res = await withParams(UUID, undefined);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("answers ok:true when the hosted bot document is missing", async () => {
    const res = await withParams(UUID, { update_id: 5, message: { chat: { id: 1 }, text: "hi" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  // A malformed stored bot config answers { ok: true } like every other bad-config case.
  it("answers ok:true when the stored bot config is malformed JSON", async () => {
    mockAdmin.from.mockImplementation((table: string) => {
      if (table === "agent_documents")
        return makeQuery({ maybeSingle: { user_id: "u1", content: "{bad json" } });
      return makeQuery({});
    });
    const res = await withParams(UUID, { update_id: 5, message: { chat: { id: 1 }, text: "hi" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });

  it("ignores a self-test update (update_id 0) without saving", async () => {
    const upsert = vi.fn();
    mockAdmin.from.mockImplementation((table: string) => {
      if (table === "agent_documents")
        return makeQuery({ maybeSingle: { user_id: "u1", content: "{}" } });
      if (table === "telegram_inbox") return { upsert } as never;
      return makeQuery({});
    });
    mockConfig.safeParse.mockReturnValue({
      success: true,
      data: { mode: "ai_chat", business_reply: false, username: "bot", persona: "", default_reply: "" },
    });
    const res = await withParams(UUID, { update_id: 0, message: { chat: { id: 1, type: "private" }, text: "hi" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(upsert).not.toHaveBeenCalled();
  });

  describe("hosted bot agent loop", () => {
    const aiChat = () => {
      mockShouldAnswer.mockReturnValue(true);
      mockConfig.safeParse.mockReturnValue({
        success: true,
        data: { mode: "ai_chat", business_reply: false, username: "bot", persona: "Be nice.", default_reply: "sorry" },
      });
      mockAdmin.from.mockImplementation((table: string) => {
        if (table === "agent_documents")
          return makeQuery({ maybeSingle: { user_id: "u1", content: "{}" } });
        if (table === "telegram_inbox") return makeQuery({ count: 1 });
        return makeQuery({});
      });
    };

    it("answers free text through runAgentLoop without owner memories, with the safe-tool denylist and a 12-step cap", async () => {
      aiChat();
      const res = await withParams(UUID, { update_id: 5, message: { chat: { id: 7, type: "private" }, from: { first_name: "Sara" }, text: "what time do you open?" } });
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ method: "sendMessage", chat_id: 7, text: "loop reply" });
      expect(mockSystem).toHaveBeenCalledWith(expect.objectContaining({ username: "bot" }), { business: false });
      expect(mockLoop).toHaveBeenCalledTimes(1);
      const [system, history, , , , opts] = mockLoop.mock.calls[0] as unknown as [string, Array<{ content: string }>, unknown, unknown, unknown, Record<string, unknown>];
      expect(system).toBe("SYS-PROMPT");
      expect(history).toEqual([{ role: "user", content: "what time do you open?" }]);
      expect(opts.usageOwner).toBe("u1");
      expect(opts.chatModel).toBe(true);
      expect(opts.maxSteps).toBe(12);
      expect(opts.deadlineMs).toBe(55_000);
      expect(opts.botId).toBeUndefined();
      expect(opts.extras).toBeUndefined();
      const disabled = opts.disabledTools as Set<string>;
      expect(disabled.has("run_code")).toBe(true);
      expect(disabled.has("browser")).toBe(true);
      expect(disabled.has("find_tools")).toBe(true);
      expect(disabled.has("remember")).toBe(true);
      expect(disabled.has("web_search")).toBe(false);
      expect(disabled.has("list_memories")).toBe(true);
    });

    it("passes group context with sender labels to the loop", async () => {
      aiChat();
      mockAdmin.from.mockImplementation((table: string) => {
        if (table === "agent_documents")
          return makeQuery({ maybeSingle: { user_id: "u1", content: "{}" } });
        if (table === "telegram_inbox")
          return makeQuery({ data: [{ from_name: "Sara", text: "hello all" }], count: 2 });
        return makeQuery({});
      });
      const res = await withParams(UUID, { update_id: 6, message: { chat: { id: 9, type: "group" }, from: { first_name: "Omar" }, text: "and me?" } });
      expect(await res.json()).toEqual({ method: "sendMessage", chat_id: 9, text: "loop reply" });
      const history = mockLoop.mock.calls[0][1] as Array<{ content: string }>;
      expect(history.map((m) => m.content).join("\n")).toContain("Sara: hello all");
      expect(history.map((m) => m.content).join("\n")).toContain("Omar (latest message, reply to this person): and me?");
    });

    it("does not call the model after the per-chat hourly AI cap", async () => {
      aiChat();
      mockAdmin.from.mockImplementation((table: string) => {
        if (table === "agent_documents")
          return makeQuery({ maybeSingle: { user_id: "u1", content: "{}" } });
        if (table === "telegram_inbox") return makeQuery({ count: 31 });
        return makeQuery({});
      });
      const res = await withParams(UUID, { update_id: 5, message: { chat: { id: 7, type: "private" }, text: "spam" } });
      expect(await res.json()).toEqual({ method: "sendMessage", chat_id: 7, text: "sorry" });
      expect(mockLoop).not.toHaveBeenCalled();
    });

    it("falls back to the default reply when the loop fails", async () => {
      aiChat();
      mockLoop.mockRejectedValue(new Error("pool down"));
      const res = await withParams(UUID, { update_id: 5, message: { chat: { id: 7, type: "private" }, text: "hi" } });
      expect(await res.json()).toEqual({ method: "sendMessage", chat_id: 7, text: "sorry" });
    });

    it("answers ok:true when the loop returns nothing", async () => {
      aiChat();
      mockLoop.mockResolvedValue("   ");
      const res = await withParams(UUID, { update_id: 5, message: { chat: { id: 7, type: "private" }, text: "hi" } });
      expect(await res.json()).toEqual({ ok: true });
    });
  });
});
