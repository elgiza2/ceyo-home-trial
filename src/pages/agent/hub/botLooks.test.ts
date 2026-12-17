import { it, expect } from "vitest";
import { BOT_COLORS, BOT_SHAPES, lookFor, normalizeBotHex, normalizeBotShape } from "./botLooks";

it("offers exactly 4 characters in bot creation: classic + the 3 chosen", () => {
  expect(BOT_SHAPES.map((shape) => shape.id)).toEqual(["cloud", "ceyo", "lavender", "aurora"]);
  for (const id of ["cloud", "ceyo", "lavender", "aurora"]) expect(normalizeBotShape(id)).toBe(id);
  // every character has its own default colour to recolour from
  expect(new Set(BOT_SHAPES.map((shape) => shape.defaultHex)).size).toBe(4);
  // bots with no saved look stay on the classic shape, never change suddenly
  const shapes = Array.from({ length: 40 }, (_, i) => lookFor({ id: `bot-${i}`, name: "Bot" }).shape);
  expect(shapes.every((shape) => shape === "cloud")).toBe(true);
});

it("maps removed shapes back onto the classic shape", () => {
  for (const kept of ["cloud", "ceyo", "lavender", "aurora"]) expect(normalizeBotShape(kept)).toBe(kept);
  for (const gone of ["heart", "ghost", "bolt"]) expect(normalizeBotShape(gone)).toBe("cloud");
  // Rejected Dec 12 characters fall back to the round bot.
  for (const gone of ["cat", "robot", "sprite", "owl", "panda", "astro", "nova", "boba", "sprout", "ba-cat", "unknown-shape"]) {
    expect(normalizeBotShape(gone)).toBe("cloud");
  }
  expect(normalizeBotShape("heart2")).toBe("cloud");
  expect(normalizeBotShape("moon")).toBe("cloud");
  expect(normalizeBotShape("diamond")).toBe("cloud");
});

it("main Ceyo character defaults to red, old black default returns red", () => {
  expect(BOT_SHAPES.find((shape) => shape.id === "ceyo")?.defaultHex).toBe("#f64943");
  expect(normalizeBotHex("#0a0605")).toBe("#f64943");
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
