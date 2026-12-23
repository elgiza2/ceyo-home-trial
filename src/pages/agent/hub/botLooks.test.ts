import { describe, expect, it } from "vitest";
import { BOT_COLORS, BOT_SHAPES, botTintFilter, lookFor, normalizeBotHex, tintShades } from "./botLooks";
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
    expect(botTintFilter("#ffffff")).toBeUndefined();
    for (const { hex } of BOT_COLORS.slice(1)) {
      expect(tintShades(hex)?.base).toBe(hex);
      expect(botTintFilter(hex)).toBeTruthy();
    }
    // Distinct filter per colour, incl. black robot colorize path.
    const filters = BOT_COLORS.slice(1).map((c) => botTintFilter(c.hex));
    expect(new Set(filters).size).toBe(filters.length);
    expect(botTintFilter("#14c96b")).toContain("hue-rotate");
    expect(botTintFilter("#151515")).toContain("grayscale");
  });
});
