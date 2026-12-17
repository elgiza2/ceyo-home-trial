import { describe, expect, it } from "vitest";
import {
  COUNTRIES, LANG_NAMES, PAGE_LANGS, country, countryName, isPageLang, marketingPaths,
} from "./localePages";

describe("localePages", () => {
  it("has 10 page languages", () => {
    expect(PAGE_LANGS).toEqual(["en", "ar", "es", "fr", "de", "pt", "ru", "tr", "hi", "zh"]);
  });
  it("names every page language", () => {
    for (const l of PAGE_LANGS) expect(LANG_NAMES[l].length).toBeGreaterThan(0);
    expect(LANG_NAMES.en).toBe("English");
    expect(LANG_NAMES.ar).toBe("العربية");
    expect(LANG_NAMES.zh).toBe("中文");
  });
  it("has 22 countries", () => {
    expect(COUNTRIES).toHaveLength(22);
  });
  it.each(COUNTRIES.map((c) => [c.code, c.en, c.ar]))(
    "%s has English and Arabic names",
    (_code, en, ar) => {
      expect(en.trim().length).toBeGreaterThan(0);
      expect(ar.trim().length).toBeGreaterThan(0);
    },
  );
  it("country() finds by code case-insensitively", () => {
    expect(country("eg")?.en).toBe("Egypt");
    expect(country("EG")?.en).toBe("Egypt");
    expect(country("us")?.en).toBe("the United States");
    expect(country("xx")).toBeUndefined();
    expect(country("")).toBeUndefined();
  });
  it.each(["en", "ar", "es", "fr", "de", "pt", "ru", "tr", "hi", "zh"])(
    "isPageLang(%s) is true",
    (l) => { expect(isPageLang(l)).toBe(true); },
  );
  it.each(["xx", "EN", "eng", "", "jp"])("isPageLang(%s) is false", (l) => {
    expect(isPageLang(l)).toBe(false);
  });
  it("countryName prefers the requested language, then extra, then English", () => {
    const eg = country("eg")!;
    expect(countryName(eg, "ar")).toBe("مصر");
    expect(countryName(eg, "es")).toBe("Egypt");
    expect(countryName(eg, "es", { eg: "Egipto" })).toBe("Egipto");
    expect(countryName(eg, "fr", { zz: "nope" })).toBe("Egypt");
  });
  it("marketingPaths includes home, pricing, compare, languages and countries", () => {
    const paths = marketingPaths();
    expect(paths).toContain("/");
    expect(paths).not.toContain("/pricing"); // canonical is /en/pricing
    expect(paths).toContain("/en/pricing");
    expect(paths).not.toContain("/en"); // canonical is "/"
    expect(paths).toContain("/compare");
    expect(paths).toContain("/compare/chatgpt");
    expect(paths).toContain("/ar");
    expect(paths).toContain("/zh/pricing");
    expect(paths).toContain("/countries");
    expect(paths).toContain("/countries/egypt");
    expect(paths).toContain("/guides");
    expect(paths.length).toBeGreaterThan(1 + 30 + 19 + 1 + 195 + 100);
  });
  it("marketingPaths has no duplicates", () => {
    const paths = marketingPaths();
    expect(new Set(paths).size).toBe(paths.length);
  });
});
