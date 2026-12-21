import { describe, expect, it } from "vitest";
import { compactMessages, messagesSize } from "./selfHealing";
import { finalizeChatTurn } from "./chatTurn.server";

/**
 * Long-task delivery guarantees (Dec 21): the finished result must reach
 * the user complete even when the stream died, a post-save step fails,
 * or the transcript grew huge mid-task.
 */
describe("long-task final delivery", () => {
  it("compacts a huge single-turn tool transcript to budget, goal intact", () => {
    const goal = "ابني التقرير الكامل من كل المصادر";
    const messages: any[] = [
      { role: "system", content: "sys" },
      { role: "system", content: "" },
      { role: "user", content: goal },
    ];
    for (let i = 0; i < 40; i++) {
      messages.push({ role: "assistant", content: null, tool_calls: [{ id: `c${i}`, type: "function", function: { name: "read_url", arguments: "{}" } }] });
      messages.push({ role: "tool", tool_call_id: `c${i}`, content: `result ${i} ` + "x".repeat(4000) });
    }
    compactMessages(messages);
    const history = messages.filter((m) => m.role !== "system");
    expect(messagesSize(history)).toBeLessThanOrEqual(60_000);
    expect(messages.find((m) => m.role === "user")?.content).toBe(goal);
    // No orphan tool results / unanswered calls survive compaction.
    const callIds = new Set(messages.flatMap((m) => (m.tool_calls ?? []).map((c: any) => c.id)));
    for (const m of messages) if (m.role === "tool") expect(callIds.has(m.tool_call_id)).toBe(true);
  });

  it("a failing post-save step never replaces the saved final answer", async () => {
    let saved: any = null;
    const db: any = {
      from: (table: string) => {
        if (table === "messages") {
          return { upsert: async (row: any) => { saved = row; return { error: null }; } };
        }
        // conversations touch blows up after the answer was saved.
        return { update: () => ({ eq: async () => { throw new Error("db down"); } }) };
      },
    };
    const out = await finalizeChatTurn({
      db,
      userId: "user-1",
      conv: { id: "conv-1", bot_id: "bot-1", group_id: null },
      bot: { id: "bot-1", name: "Sam", instructions: null, look: null },
      rid: "reply-1",
      text: "النتيجة النهائية الكاملة",
      events: [],
      registry: null,
      trackedTask: { registered: false },
      turnHistory: [{ role: "user", content: "اعمل التقرير" } as never],
      appMetadata: { memory_auto_extract: false },
      notify: false,
    });
    expect(saved?.content).toBe("النتيجة النهائية الكاملة");
    expect(out.waiting).toBe(false);
  });
});
