import { describe, expect, it } from "vitest";
import { INDEXABLE_COUNTRY_CODES, isIndexableCountry } from "./indexable";
import { COUNTRY_PAGES } from "./list";
import { COUNTRIES } from "@/components/landing/localePages";

describe("indexable country markets", () => {
  it("matches the curated landing markets", () => {
    expect([...INDEXABLE_COUNTRY_CODES].sort()).toEqual(COUNTRIES.map((c) => c.code).sort());
  });
  it("every indexable code has a country page", () => {
    const codes = new Set(COUNTRY_PAGES.map((c) => c.code));
    for (const code of INDEXABLE_COUNTRY_CODES) expect(codes.has(code)).toBe(true);
  });
  it("markets are indexable, thin pages are not", () => {
    expect(isIndexableCountry("eg")).toBe(true);
    expect(isIndexableCountry("US")).toBe(true);
    expect(isIndexableCountry("jp")).toBe(false);
    expect(isIndexableCountry("va")).toBe(false);
    expect(isIndexableCountry("")).toBe(false);
  });
});
