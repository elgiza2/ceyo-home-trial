import { describe, expect, it } from "vitest";
import { buildTranscript } from "./transcript";
import type { RawEvent } from "./client";

const user = (id: string, text: string): RawEvent => ({ id, type: "user.message", content: [{ type: "text", text }] });
const run = (id: string): RawEvent => ({ id: `${id}-run`, type: "session.status_running", messageId: id });
const answer = (id: string, text: string): RawEvent => ({ id: `${id}-t`, type: "agent.message", parts: [{ type: "text", text, stream_id: id }] });
const idle = (id: string): RawEvent => ({ id: `${id}-idle`, type: "session.status_idle", stop_reason: { type: "end_turn" } });

describe("agent turn identity", () => {
  it("keeps the same turn id when an older history page is prepended", () => {
    const page = [user("u2", "second"), run("r2"), answer("r2", "answer two"), idle("r2")];
    const before = buildTranscript(page, "en", false).filter((t) => t.type === "agent").map((t) => t.id);
    const older = [user("u1", "first"), run("r1"), answer("r1", "answer one"), idle("r1")];
    const after = buildTranscript([...older, ...page], "en", false).filter((t) => t.type === "agent").map((t) => t.id);
    expect(after).toEqual(["a-r1-run", ...before]);
    expect(before).toEqual(["a-r2-run"]);
  });

  it("derives the id from the stream when there is no run event", () => {
    const turns = buildTranscript([answer("welcome-1", "hello")], "en", false);
    expect(turns[0]).toMatchObject({ type: "agent", id: "a-welcome-1" });
  });

  it("lands a late tool result card on the turn that made the call, not the current turn", () => {
    const turns = buildTranscript([
      user("u1", "make a file"),
      run("r1"),
      { id: "call-ev", type: "agent.tool_use", part: { type: "tool_call", call_id: "c1", tool_name: "save_file", args: {} } },
      answer("r1", "working on it"),
      idle("r1"),
      user("u2", "and another thing"),
      run("r2"),
      answer("r2", "second answer"),
      // The first turn's result only shows up now (late ordering).
      { id: "result-ev", type: "agent.tool_result", part: { type: "tool_result", call_id: "c1", tool_name: "save_file", status: "ok", result: JSON.stringify({ type: "ceyo.file", id: "doc1", name: "report.txt" }) } },
      idle("r2"),
    ], "en", false);
    const agents = turns.filter((t) => t.type === "agent");
    expect(agents).toHaveLength(2);
    expect(agents[0].type === "agent" ? agents[0].cards : []).toContainEqual(expect.objectContaining({ kind: "file", id: "doc1" }));
    expect(agents[1].type === "agent" ? agents[1].cards : []).toEqual([]);
    expect(agents[0].type === "agent" ? agents[0].steps[0].status : "").toBe("done");
  });

  it("gives a reused reasoning stream its own step in the later turn", () => {
    const turns = buildTranscript([
      user("u1", "one"),
      run("r1"),
      { id: "th1", type: "agent.reasoning", part: { type: "reasoning", text: "first thought", stream_id: "same" } },
      answer("r1", "one"),
      idle("r1"),
      user("u2", "two"),
      run("r2"),
      { id: "th2", type: "agent.reasoning", part: { type: "reasoning", text: "second thought", stream_id: "same" } },
      answer("r2", "two"),
      idle("r2"),
    ], "en", false);
    const agents = turns.filter((t) => t.type === "agent");
    expect(agents[0].type === "agent" ? agents[0].steps.map((s) => s.detail) : []).toEqual(["first thought"]);
    expect(agents[1].type === "agent" ? agents[1].steps.map((s) => s.detail) : []).toEqual(["second thought"]);
  });
});
