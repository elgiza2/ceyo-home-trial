import { describe, expect, it } from "vitest";
import { BOT_COLORS, BOT_SHAPES, botTintTable, lookFor, normalizeBotHex, tintShades } from "./botLooks";
describe("bot looks", () => {
  it("palette is exactly twelve distinct colours", () => {
    expect(BOT_COLORS.map((c) => c.hex)).toEqual(["#ffffff", "#151515", "#8a8a8a", "#ff3b1f", "#ff7a00", "#ffc400", "#22c55e", "#00b8a9", "#00a8e8", "#2f5bff", "#8b5cf6", "#ec2ea6"]);
  });
  it("every shape is a distinct bot, no duplicates", () => {
    expect(new Set(BOT_SHAPES.map((s) => s.id)).size).toBe(BOT_SHAPES.length);
    const images = BOT_SHAPES.map((s) => s.image).filter(Boolean);
    expect(new Set(images).size).toBe(images.length);
    // Owner-approved nine live bots only (Dec 29, 2026): Aurora, Shodi and
    // My friend/lavender removed; Ceyo is the original red.
    expect(BOT_SHAPES.map((s) => s.id)).toEqual(["landing-ceyo", "shodi-anchor", "shodi-challenger", "shodi-quietflame", "shodi-stargazer", "shodi-storyweaver", "shodi-sunbeam", "shodi-wanderer", "shodi-wildcard"]);
    expect(BOT_SHAPES.every((s) => s.live?.body && s.live?.eyes)).toBe(true);
  });
  it("saved server look wins and colour normalizes to palette", () => {
    expect(lookFor({ id: "x", name: "X", look: { shape: "heart", hex: "#00ff00" } })).toEqual({ shape: "landing-ceyo", hex: "#22c55e" });
    expect(normalizeBotHex("#2f5bff")).toBe("#2f5bff");
  });
  it("defaults distribute distinct characters in their original colours", () => {
    const looks = Array.from({ length: 60 }, (_, i) => lookFor({ id: `bot-${i}`, name: `Bot ${i}` }));
    expect(new Set(looks.map((l) => l.shape)).size).toBe(9);
    // No random tint: every bot keeps its own original colours by default.
    expect(looks.every((l) => l.hex === "#ffffff")).toBe(true);
    expect(BOT_SHAPES.length).toBe(9);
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
