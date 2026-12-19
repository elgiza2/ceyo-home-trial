import { describe, expect, it } from "vitest";
import { dedupeById, mergeSessions, sortChatRows, sortSessions } from "./chatOrder";

const s = (id: string, createdAt: string, updatedAt?: string) => ({ id, createdAt, updatedAt });

describe("chat order", () => {
  it("orders by last activity, not thread creation", () => {
    const out = sortSessions([
      s("new-idle", "2026-12-19T10:00:00Z", "2026-12-19T10:00:00Z"),
      s("old-active", "2026-12-01T10:00:00Z", "2026-12-19T11:00:00Z"),
    ]);
    expect(out.map((x) => x.id)).toEqual(["old-active", "new-idle"]);
  });
  it("dedupes keeping freshest and breaks ties stably", () => {
    const out = sortSessions([
      s("b", "2026-12-19T10:00:00Z"), s("a", "2026-12-19T10:00:00Z"),
      s("b", "2026-12-19T10:00:00Z", "2026-12-19T12:00:00Z"),
    ]);
    expect(out.map((x) => x.id)).toEqual(["b", "a"]);
    expect(out[0].updatedAt).toContain("12:00");
  });
  it("merge never regresses a locally newer row or drops missing rows", () => {
    const out = mergeSessions(
      [s("a", "2026-12-19T09:00:00Z", "2026-12-19T12:00:00Z"), s("gone", "2026-12-19T08:00:00Z")],
      [s("a", "2026-12-19T09:00:00Z", "2026-12-19T10:00:00Z")],
    );
    expect(out.map((x) => x.id)).toEqual(["a", "gone"]);
    expect(out[0].updatedAt).toContain("12:00");
  });
  it("rows: pinned, then activity, then name", () => {
    const out = sortChatRows([
      { key: "bot:z", name: "Zed", activity: 99, pinned: false },
      { key: "bot:a", name: "Ann", activity: 1, pinned: true },
      { key: "group:g", name: "Grp", activity: 50, pinned: false },
    ]);
    expect(out.map((x) => x.key)).toEqual(["bot:a", "bot:z", "group:g"]);
  });
  it("dedupeById keeps first", () => {
    expect(dedupeById([{ id: "a", v: 1 }, { id: "a", v: 2 }])).toEqual([{ id: "a", v: 1 }]);
  });
});
