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
