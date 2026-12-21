import { describe, expect, it } from "vitest";
import { normalizeChatHistory, selectTurnContextRows, type TurnContextRow } from "./chatHistory";

const row = (id: string, role: string, at: string, content = id, metadata?: unknown): TurnContextRow =>
  ({ id, role, content, created_at: at, metadata });

// Newest first, as loaded from the DB.
const rows: TurnContextRow[] = [
  row("a2", "assistant", "2026-12-21T10:05:00Z", "second answer"),
  row("u2", "user", "2026-12-21T10:04:00Z", "second question"),
  row("a1", "assistant", "2026-12-21T10:02:00Z", "first answer"),
  row("u1", "user", "2026-12-21T10:01:00Z", "first question"),
];

describe("selectTurnContextRows", () => {
  it("without a checkpoint or trigger keeps everything, trigger is newest user", () => {
    const out = selectTurnContextRows(rows, {});
    expect(out.rows.map((r) => r.id)).toEqual(["a2", "u2", "a1", "u1"]);
    expect(out.trigger?.id).toBe("u2");
    expect(out.latestUser?.id).toBe("u2");
  });

  it("checkpoint-covered rows are not re-sent under the summary", () => {
    const out = selectTurnContextRows(rows, { summary: "earlier…", summaryAt: "2026-12-21T10:03:00Z" });
    expect(out.rows.map((r) => r.id)).toEqual(["a2", "u2"]);
  });

  it("empty post-checkpoint slice does not fall back to full history; trigger stays", () => {
    // Checkpoint saved after every row (e.g. mid-run, queued trigger older).
    const out = selectTurnContextRows(rows, { summary: "all of it", summaryAt: "2026-12-21T10:06:00Z" });
    expect(out.rows.map((r) => r.id)).toEqual(["u2"]);
    const history = normalizeChatHistory(out.rows);
    expect(history.map((m) => m.content)).toEqual(["second question"]);
  });

  it("an older queued trigger truncates later messages and binds memory to it", () => {
    const out = selectTurnContextRows(rows, { triggerMessageId: "u1" });
    expect(out.trigger?.id).toBe("u1");
    expect(out.latestUser?.id).toBe("u2");
    expect(out.rows.map((r) => r.id)).toEqual(["u1"]);
  });

  it("queued trigger predating the checkpoint is kept, covered rows are not", () => {
    const withQueued: TurnContextRow[] = [
      row("u3", "user", "2026-12-21T10:07:00Z", "newest"),
      row("a2", "assistant", "2026-12-21T10:05:00Z", "second answer"),
      row("u2", "user", "2026-12-21T10:04:00Z", "queued question", { queued: true }),
      row("a1", "assistant", "2026-12-21T10:02:00Z", "first answer"),
      row("u1", "user", "2026-12-21T10:01:00Z", "first question"),
    ];
    const out = selectTurnContextRows(withQueued, {
      summary: "covered", summaryAt: "2026-12-21T10:06:00Z", triggerMessageId: "u2",
    });
    expect(out.trigger?.content).toBe("queued question");
    expect(out.rows.map((r) => r.id)).toEqual(["u2"]);
  });

  it("a deleted or missing explicit trigger falls back to the newest user", () => {
    const deleted = [row("u2", "user", "2026-12-21T10:04:00Z", "", { deleted_at: "x" }), ...rows.slice(2)];
    expect(selectTurnContextRows(deleted, { triggerMessageId: "u2" }).trigger?.id).toBe("u1");
    expect(selectTurnContextRows(rows, { triggerMessageId: "nope" }).trigger?.id).toBe("u2");
  });

  it("rows after the newest user stay context when no explicit trigger", () => {
    const bg: TurnContextRow[] = [
      row("bg", "assistant", "2026-12-21T10:06:00Z", "background result", { fromJob: "j" }),
      ...rows,
    ];
    const out = selectTurnContextRows(bg, {});
    expect(out.rows.map((r) => r.id)).toContain("bg");
    expect(out.trigger?.id).toBe("u2");
  });
});
