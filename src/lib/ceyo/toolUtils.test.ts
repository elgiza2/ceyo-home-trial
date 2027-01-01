import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { catalogTools } from "./catalogTools.server";
import { searchCatalog } from "./toolCatalog";
import { contrastRatio, convertUnits, formatJson, parseHexColor, slugify, textStats } from "./toolUtils";

describe("parseHexColor + contrastRatio", () => {
  it("parses short and long hex", () => {
    expect(parseHexColor("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(parseHexColor("007aff")).toEqual({ r: 0, g: 122, b: 255 });
    expect(() => parseHexColor("#12")).toThrow("Invalid hex colour");
    expect(() => parseHexColor("red")).toThrow("Invalid hex colour");
  });
  it("black on white is 21:1 and passes everything", () => {
    const c = contrastRatio("#000000", "#ffffff");
    expect(c.ratio).toBe(21);
    expect(c.aaNormal).toBe(true);
    expect(c.aaaNormal).toBe(true);
  });
  it("order does not matter and weak pairs fail AA normal", () => {
    expect(contrastRatio("#ffffff", "#000").ratio).toBe(21);
    const weak = contrastRatio("#aaaaaa", "#ffffff");
    expect(weak.ratio).toBeLessThan(4.5);
    expect(weak.aaNormal).toBe(false);
  });
});

describe("convertUnits", () => {
  it("converts within a category", () => {
    expect(convertUnits(1, "km", "m")).toEqual({ value: 1000, from: "km", to: "m", category: "length" });
    expect(convertUnits(100, "c", "f").value).toBe(212);
    expect(convertUnits(0, "Celsius", "kelvin").value).toBe(273.15);
    expect(convertUnits(2, "kg", "pounds").value).toBeCloseTo(4.409245, 4);
    expect(convertUnits(1, "mb", "kb").value).toBe(1000);
    expect(convertUnits(1, "mib", "kib").value).toBe(1024);
  });
  it("rejects unknown and cross-category units", () => {
    expect(() => convertUnits(1, "km", "kg")).toThrow("Cannot convert");
    expect(() => convertUnits(1, "furlong", "m")).toThrow("Unknown unit");
    expect(() => convertUnits(1, "c", "m")).toThrow("Cannot convert");
  });
});

describe("formatJson + textStats + slugify", () => {
  it("pretty-prints, minifies and reports invalid JSON", () => {
    expect(formatJson('{"a":1}', "pretty").output).toBe('{\n  "a": 1\n}');
    expect(formatJson('{ "a" : 1 }', "minify").output).toBe('{"a":1}');
    expect(formatJson('{"a":1}', "validate").valid).toBe(true);
    const bad = formatJson("{nope", "pretty");
    expect(bad.valid).toBe(false);
    expect(bad.error).toBeTruthy();
  });
  it("counts words, sentences and reading time", () => {
    const s = textStats("One two three. Four five!\n\nSix.");
    expect(s.words).toBe(6);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.readingTimeMinutes).toBe(0);
    expect(textStats("word ".repeat(200)).readingTimeMinutes).toBe(1);
    expect(textStats("").words).toBe(0);
  });
  it("slugifies English and Arabic titles", () => {
    expect(slugify("Hello World 2027!")).toBe("hello-world-2027");
    expect(slugify("  Café — Best   Coffee ")).toBe("cafe-best-coffee");
    expect(slugify("أفضل قهوة في القاهرة")).toBe("افضل-قهوة-في-القاهرة");
    expect(slugify("!!!")).toBe("");
  });
});

describe("catalog registration of the utility tools", () => {
  const byName = (name: string) => catalogTools().find((t) => t.name === name)!;
  it("registers all five with Arabic keywords", () => {
    for (const n of ["color_contrast", "unit_converter", "json_tools", "text_stats", "slugify_url"]) {
      expect(byName(n), n).toBeTruthy();
      expect(byName(n).entry.keywords.some((k) => /[\u0600-\u06FF]/.test(k)), n).toBe(true);
    }
  });
  it("find_tools search surfaces them in English and Arabic", () => {
    const entries = catalogTools().map((t) => t.entry);
    expect(searchCatalog(entries, "contrast wcag").map((e) => e.name)).toContain("color_contrast");
    expect(searchCatalog(entries, "تباين الألوان").map((e) => e.name)).toContain("color_contrast");
    expect(searchCatalog(entries, "تحويل الوحدات").map((e) => e.name)).toContain("unit_converter");
    expect(searchCatalog(entries, "تنسيق json").map((e) => e.name)).toContain("json_tools");
    expect(searchCatalog(entries, "عدد الكلمات").map((e) => e.name)).toContain("text_stats");
    expect(searchCatalog(entries, "slug رابط").map((e) => e.name)).toContain("slugify_url");
  });
  it("runs end to end", async () => {
    expect(JSON.parse(await byName("color_contrast").run({ foreground: "#000000", background: "#ffffff" })).ratio).toBe(21);
    expect(JSON.parse(await byName("unit_converter").run({ value: 100, from: "c", to: "f" })).value).toBe(212);
    expect(JSON.parse(await byName("json_tools").run({ text: '{"a":1}', mode: "minify" })).output).toBe('{"a":1}');
    expect(JSON.parse(await byName("text_stats").run({ text: "one two three" })).words).toBe(3);
    expect(JSON.parse(await byName("slugify_url").run({ title: "Hello World" })).slug).toBe("hello-world");
    await expect(byName("slugify_url").run({ title: "!!!" })).rejects.toThrow();
    await expect(byName("color_contrast").run({ foreground: "red", background: "#fff" })).rejects.toThrow();
  });
  it("TOOLS.md lists every catalogue tool (no silent additions)", () => {
    const doc = readFileSync(join(process.cwd(), "src/lib/ceyo/TOOLS.md"), "utf8");
    for (const t of catalogTools()) expect(doc, t.name).toContain(t.name);
  });
});
