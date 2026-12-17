import { it, expect } from "vitest";
import { BOT_COLORS, BOT_SHAPES, lookFor, normalizeBotHex, normalizeBotShape } from "./botLooks";

it("offers the original four plus the Shodi HQ bots", () => {
  expect(BOT_SHAPES.map((shape) => shape.id)).toEqual(["cloud", "heart", "ghost", "bolt", "shodi-shodi", "shodi-anchor", "shodi-challenger", "shodi-quietflame", "shodi-stargazer", "shodi-storyweaver", "shodi-sunbeam", "shodi-wanderer", "shodi-wildcard"]);
  expect(BOT_SHAPES.slice(4).every((shape) => shape.image?.startsWith("/brand/characters/shodi-"))).toBe(true);
  const shapes = Array.from({ length: 40 }, (_, i) => lookFor({ id: `bot-${i}`, name: "Bot" }).shape);
  expect(shapes.every((shape) => ["cloud", "heart", "ghost", "bolt"].includes(shape))).toBe(true);
  expect(new Set(shapes).size).toBeGreaterThan(1);
});

it("maps removed shapes back onto the original four", () => {
  for (const kept of ["cloud", "heart", "ghost", "bolt"]) expect(normalizeBotShape(kept)).toBe(kept);
  // Rejected Dec 12 characters fall back to the round bot.
  for (const gone of ["cat", "robot", "sprite", "owl", "panda", "astro", "nova", "boba", "sprout", "ba-cat", "unknown-shape"]) {
    expect(normalizeBotShape(gone)).toBe("cloud");
  }
  expect(normalizeBotShape("heart2")).toBe("heart");
  expect(normalizeBotShape("moon")).toBe("ghost");
  expect(normalizeBotShape("diamond")).toBe("bolt");
});

it("keeps the primary bot a white round bot", () => {
  expect(lookFor({ name: "Ceyo", isDefault: true })).toEqual({ shape: "cloud", hex: "#ffffff" });
});

it("has no blue or purple bot colours; removed colours return as Ceyo pink", () => {
  const removed = ["#1484ff", "#5ac8fa", "#8a55ff", "#bf5af2", "#8295ff", "#389dff"];
  for (const hex of removed) {
    expect(BOT_COLORS.some((c) => c.hex === hex)).toBe(false);
    expect(normalizeBotHex(hex)).toBe("#ec4899");
  }
  expect(lookFor({ name: "B", color: "ocean" }).hex).toBe("#ec4899");
  expect(lookFor({ name: "B", color: "aurora" }).hex).toBe("#ec4899");
});
