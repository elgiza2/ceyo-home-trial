import { describe, expect, it } from "vitest";
import { visibleBots } from "./visibleBots";

describe("visibleBots", () => {
  const bots = [
    { id: "main", look: { hidden: true } },
    { id: "qa", look: { hidden: true } },
    { id: "friend", look: { shape: "x" } },
    { id: "plain", look: null },
    { id: "string", look: { hidden: "true" } },
  ];
  it("drops only explicitly hidden bots and never the primary", () => {
    expect(visibleBots(bots, "main").map((b) => b.id)).toEqual(["main", "friend", "plain", "string"]);
  });
});

describe("visibleBots QA pile", () => {
  const bot = (id: string, name: string, extra: object = {}) => ({ id, name, created_at: "2026-12-28T10:00:00Z", look: null, ...extra });
  const pile = [1, 2, 3, 4, 5].map((n) => bot(`q${n}`, `QA bot ${n}`));
  const real = [bot("f", "My friend"), bot("a", "سييو"), bot("g", "Group"), bot("old", "Test coach", { created_at: "2026-12-01T00:00:00Z" })];

  it("hides the pile and keeps real, primary, grouped and restored bots", () => {
    const restored = bot("r", "Verify", { look: { hidden: false } });
    expect(visibleBots([...pile, ...real, restored], "q1", new Set(["q2"])).map((b) => b.id))
      .toEqual(["q1", "q2", "f", "a", "g", "old", "r"]);
  });
  it("leaves a few test-named bots alone", () => {
    expect(visibleBots(pile.slice(0, 2), null)).toHaveLength(2);
  });
});
