import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeGateReply } from "./subscribeGate.server";

vi.mock("./cerebrasCompletion.server", () => ({
  generateCerebrasChatCompletion: vi.fn(async () => ({ choices: [{ message: { content: "  Here is how to subscribe.  " } }] })),
}));

const generate = async () => (await import("./cerebrasCompletion.server")).generateCerebrasChatCompletion as unknown as ReturnType<typeof vi.fn>;

type Db = {
  from: ReturnType<typeof vi.fn>;
  inserted: unknown[];
  updated: unknown[];
  rows: Array<{ id?: string; role: string; content: string; created_at?: string; metadata?: unknown }>;
  savedIds: Set<string>;
};

const fakeDb = (rows: Db["rows"] = []): Db => {
  const db: Db = { from: vi.fn(), inserted: [], updated: [], rows, savedIds: new Set() };
  db.from.mockImplementation((table: string) => {
    if (table === "messages") {
      const chain: Record<string, unknown> = {};
      let eqId = "";
      chain.select = () => chain;
      chain.eq = (col: string, val: string) => { if (col === "id") eqId = val; return chain; };
      chain.order = () => chain;
      chain.limit = async () => ({ data: rows.map((r, i) => ({ id: r.id ?? `m-${i}`, created_at: r.created_at ?? `2026-12-19T00:00:${String(i).padStart(2, "0")}Z`, metadata: r.metadata ?? {}, ...r })) });
      chain.maybeSingle = async () => ({ data: db.savedIds.has(eqId) ? { id: eqId } : null, error: null });
      chain.upsert = (row: { id: string }) => ({
        select: async () => {
          if (db.savedIds.has(row.id)) return { data: [], error: null };
          db.savedIds.add(row.id);
          db.inserted.push(row);
          return { data: [{ id: row.id }], error: null };
        },
      });
      chain.update = (row: unknown) => {
        db.updated.push(row);
        const u: Record<string, unknown> = {};
        u.eq = () => u;
        u.then = (resolve: (v: unknown) => void) => resolve({ data: null, error: null });
        return u;
      };
      return chain;
    }
    const chain: Record<string, unknown> = {};
    chain.update = (row: unknown) => {
      db.updated.push(row);
      return { eq: async () => ({ data: null, error: null }) };
    };
    return chain;
  });
  return db;
};

const status = (over: Record<string, unknown> = {}) => ({
  plan: "free",
  isPaid: false,
  hasAccess: false,
  trialActive: false,
  trialEndsAt: null,
  trialUsed: false,
  tokensToday: 0,
  tokenLimit: 50000,
  allowanceUsd: 10,
  spentUsd: 0,
  remainingUsd: 10,
  stepUsd: 0.01,
  ...over,
});

async function readEvents(res: Response) {
  const text = await res.text();
  return text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)));
}

describe("subscribeGateReply", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });
  it("returns an SSE stream with running, message and idle events", async () => {
    const db = fakeDb([{ role: "user", content: "make a website" }]);
    const res = await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status());
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const events = await readEvents(res);
    expect(events).toHaveLength(3);
    expect(events[0].type).toBe("session.status_running");
    expect(events[1].type).toBe("agent.message");
    expect(events[1].parts[0].text).toBe("Here is how to subscribe.");
    expect(events[2]).toMatchObject({ type: "session.status_idle", stop_reason: { type: "end_turn" } });
  });
  it("saves the reply as a gated assistant message and touches the conversation", async () => {
    const db = fakeDb();
    await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: null }, status());
    expect(db.inserted).toHaveLength(1);
    const row = db.inserted[0] as Record<string, unknown>;
    expect(row).toMatchObject({ conversation_id: "conv-1", user_id: "user-1", bot_id: null, role: "assistant", content: "Here is how to subscribe." });
    expect((row.metadata as Record<string, unknown>).subscribeGate).toBe(true);
    expect(db.updated).toHaveLength(1);
    expect((db.updated[0] as Record<string, unknown>).updated_at).toBeTruthy();
  });
  it("passes the last 6 messages (newest first from the db, chronological to the model)", async () => {
    // The db returns newest-first, so simulate that: msg-7 is the newest row.
    const rows = Array.from({ length: 8 }, (_, i) => ({ role: (7 - i) % 2 === 0 ? "user" : "assistant", content: `msg-${7 - i}` }));
    const db = fakeDb(rows);
    await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status());
    const fn = await generate();
    const messages = fn.mock.calls[0][0] as Array<{ role: string; content: string }>;
    expect(messages[0].role).toBe("system");
    expect(messages[0].content).toContain("You are Ceyo, a friendly assistant.");
    // The db returns newest-first; the gate reverses them, so msg-7 (newest) is last.
    expect(messages.at(-1)).toEqual({ role: "assistant", content: "msg-7" });
    // Only the newest 6 reach the model: msg-7..msg-2, chronological.
    expect(messages[1]).toEqual({ role: "user", content: "msg-2" });
    expect(messages).toHaveLength(7);
  });
  it("falls back to the local fallback when generation fails", async () => {
    const fn = await generate();
    fn.mockRejectedValueOnce(new Error("model down"));
    const db = fakeDb([{ role: "user", content: "عايز موقع" }]);
    const res = await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status());
    const events = await readEvents(res);
    expect(events[1].parts[0].text).toContain("حابب أساعدك في ده فورًا!");
  });
  it("falls back when the model returns an empty answer", async () => {
    const fn = await generate();
    fn.mockResolvedValueOnce({ choices: [{ message: { content: "   " } }] });
    const db = fakeDb([{ role: "user", content: "hello" }]);
    const res = await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status());
    const events = await readEvents(res);
    expect(events[1].parts[0].text).toContain("I'd love to help with that!");
  });
  it("uses the daily-limit prompt when the cap is hit", async () => {
    const db = fakeDb();
    await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status({ tokensToday: 50000, tokenLimit: 50000 }));
    const fn = await generate();
    const system = fn.mock.calls[0][0][0].content as string;
    expect(system).toContain("used today's 50,000-token allowance");
  });
  it("answers a blocked message once: a replay posts no second daily-limit reply", async () => {
    const db = fakeDb([{ id: "u-1", role: "user", content: "اعمل المهمة", metadata: { queued: true } }]);
    const first = await readEvents(await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status({ tokensToday: 50000, tokenLimit: 50000 }), "u-1"));
    expect(first.filter((e) => e.type === "agent.message")).toHaveLength(1);
    expect(db.inserted).toHaveLength(1);
    // queued backlog consumed by the gate answer
    expect(db.updated.some((u) => (u as { metadata?: { gate_answered_by?: string } }).metadata?.gate_answered_by)).toBe(true);
    const replay = await readEvents(await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status({ tokensToday: 50000, tokenLimit: 50000 }), "u-1"));
    expect(replay.filter((e) => e.type === "agent.message")).toHaveLength(0);
    expect(db.inserted).toHaveLength(1);
  });
  it("shares one id across the three events", async () => {
    const db = fakeDb();
    const res = await subscribeGateReply(db as never, "user-1", { id: "conv-1", bot_id: "bot-1" }, status());
    const events = await readEvents(res);
    const id = events[1].id as string;
    expect(events[0].id).toBe(`${id}-run`);
    expect(events[2].id).toBe(`${id}-idle`);
    expect(events[1].parts[0].stream_id).toBe(id);
  });
});
