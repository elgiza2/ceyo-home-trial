import { describe, expect, it } from "vitest";
import { BOT_COLORS, BOT_SHAPES, lookFor, normalizeBotHex } from "./botLooks";
describe("bot looks", () => {
  it("palette is exactly six distinct colours", () => {
    expect(BOT_COLORS).toHaveLength(6);
    expect(new Set(BOT_COLORS.map((c) => c.hex)).size).toBe(6);
  });
  it("saved server look wins and colour normalizes to palette", () => {
    expect(lookFor({ id: "x", name: "X", look: { shape: "heart", hex: "#00ff00" } })).toEqual({ shape: "heart", hex: "#14c96b" });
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
