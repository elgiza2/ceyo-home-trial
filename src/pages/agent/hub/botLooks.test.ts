import { describe, expect, it } from "vitest";
import { BOT_COLORS, BOT_SHAPES, botTintTable, lookFor, normalizeBotHex, tintShades } from "./botLooks";
describe("bot looks", () => {
  it("palette is exactly six distinct colours", () => {
    expect(BOT_COLORS.map((c) => c.hex)).toEqual(["#ffffff", "#ec4899", "#ff6a00", "#ffd60a", "#14c96b", "#151515"]);
  });
  it("every shape is a distinct bot, no duplicates", () => {
    expect(new Set(BOT_SHAPES.map((s) => s.id)).size).toBe(BOT_SHAPES.length);
    const images = BOT_SHAPES.map((s) => s.image).filter(Boolean);
    expect(new Set(images).size).toBe(images.length);
    expect(BOT_SHAPES.slice(0, 4).map((s) => s.id)).toEqual(["landing-lavender", "landing-ceyo", "landing-aurora", "landing-ceyo-black"]);
  });
  it("saved server look wins and colour normalizes to palette", () => {
    expect(lookFor({ id: "x", name: "X", look: { shape: "heart", hex: "#00ff00" } })).toEqual({ shape: "landing-ceyo", hex: "#14c96b" });
    expect(normalizeBotHex("#ec4899")).toBe("#ec4899");
  });
  it("defaults distribute distinct characters and palette colours", () => {
    const looks = Array.from({ length: 60 }, (_, i) => lookFor({ id: `bot-${i}`, name: `Bot ${i}` }));
    expect(new Set(looks.map((l) => l.shape)).size).toBeGreaterThan(8);
    expect(new Set(looks.map((l) => l.hex)).size).toBe(6);
    expect(looks.every((l) => BOT_COLORS.some((c) => c.hex === l.hex))).toBe(true);
    expect(BOT_SHAPES.length).toBeGreaterThan(8);
  });
});

describe("bot colour tinting", () => {
  it("white keeps character colours, other palette colours recolor", () => {
    expect(tintShades("#ffffff")).toBeNull();
    expect(botTintTable("#ffffff")).toBeNull();
    for (const { hex } of BOT_COLORS.slice(1)) {
      expect(tintShades(hex)?.base).toBe(hex);
      expect(botTintTable(hex)).toBeTruthy();
    }
    // Exact: at the body-luminance anchor the table returns the chosen
    // hex itself, and white eyes (luminance 1) stay white.
    for (const anchor of [0.057, 0.116, 0.699]) {
      for (const { hex } of BOT_COLORS.slice(1)) {
        const t = botTintTable(hex, anchor)!;
        const idx = Math.round(anchor * 32);
        const got = [t.r, t.g, t.b].map((c) => Math.round(parseFloat(c.split(" ")[idx]) * 255));
        const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        got.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(14));
        expect([t.r, t.g, t.b].map((c) => c.split(" ").at(-1))).toEqual(["1.0000", "1.0000", "1.0000"]);
      }
    }
  });
});
