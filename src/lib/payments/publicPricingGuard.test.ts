import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EGYPT_PLAN_PRICES_EGP, INTRO_LADDER_USD, PLAN_PRICES } from "./plans";
import { buildLandingHtml } from "@/components/landing/buildLanding";
import { COUNTRIES, PAGE_LANGS } from "@/components/landing/localePages";
import { compareIndex, comparePage } from "@/components/compare/buildCompare";
import { TOOLS } from "@/components/compare/tools";
import { GUIDE_PAGES, guidePage, guidesIndex } from "@/components/guides/buildGuide";
import { plansFor, pricingText } from "@/components/countries/shared";
import { countryPageResponse } from "@/components/countries/serveCountry.server";

/**
 * Guard for the Dec 24, 2026 Egypt-price flip: live surfaces showed
 * EGP 47/94/282 (the FX equivalent of the $1/$2/$6 intro steps) as the
 * Egypt plan price and published token numbers (150k/450k/900k), while
 * buildLanding itself was correct — another surface/deploy wrote over it.
 *
 * Owner-approved truth (plans.ts is the single source):
 * - Intro ladder $1/$2/$6 for months 1-3, then $20/$60/$120.
 * - Egypt fixed EGP 350/1,050/2,100 a month (3,500/10,500/21,000 a year)
 *   from month four; the intro step's EGP equivalent is a checkout
 *   disclosure only, never the displayed plan price.
 * - Token numbers are never published.
 *
 * Every public pricing surface's generated HTML is scanned here, so any
 * future surface, template or copy edit that reintroduces an FX Egypt
 * amount or a token number fails the suite before it can ship.
 */

const ALLOWED_EGYPT_EGP = new Set([350, 1050, 2100, 3500, 10500, 21000]);
const appLink = (p: string) => `https://web.ceyo.si${p}`;
const origin = "https://ceyo.si";

/** Arabic-Indic / Eastern Arabic digits and thousand separators -> plain. */
const normalizeDigits = (s: string) =>
  s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/(\d)[,٬\s](?=\d{3}\b)/g, "$1");

/** Every Egypt amount a visitor or crawler can read: "EGP 350",
 *  "350 جنيه", and JSON-LD offers priced in EGP. */
function egyptAmounts(html: string): number[] {
  const text = normalizeDigits(html);
  const amounts: number[] = [];
  for (const m of text.matchAll(/EGP\s*([\d][\d,]*)/g)) amounts.push(Number(m[1].replace(/,/g, "")));
  for (const m of text.matchAll(/([\d][\d,]*)\s*جنيه/g)) amounts.push(Number(m[1].replace(/,/g, "")));
  for (const m of text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    const walk = (v: unknown): void => {
      if (Array.isArray(v)) return v.forEach(walk);
      if (!v || typeof v !== "object") return;
      const o = v as Record<string, unknown>;
      if (o.priceCurrency === "EGP") {
        for (const k of ["price", "lowPrice", "highPrice"]) {
          if (typeof o[k] === "number") amounts.push(o[k] as number);
        }
      }
      Object.values(o).forEach(walk);
    };
    try { walk(JSON.parse(m[1])); } catch { /* non-JSON block: text scan above still applies */ }
  }
  return amounts;
}

const TOKEN_STEMS = "tokens?|jetons?|токен\\w*|توكن\\w*|توکن\\w*|词元|トークン|토큰|टोकन|টোকেন";
const TOKEN_NUMBER = new RegExp(
  `\\d[\\d,.]*\\s*k?\\s*(?:${TOKEN_STEMS})|(?:${TOKEN_STEMS})\\s*(?:per|/|a)\\s*(?:day|month|يوم|شهر)|\\b(?:150|450|900)\\s*k\\s*(?:${TOKEN_STEMS})?\\b`,
  "i",
);

function expectCleanPricing(name: string, html: string) {
  const bad = egyptAmounts(html).filter((a) => !ALLOWED_EGYPT_EGP.has(a));
  expect(bad, `${name}: Egypt amounts outside the fixed catalogue`).toEqual([]);
  expect(html, `${name}: published token number`).not.toMatch(TOKEN_NUMBER);
}

describe("catalogue truth (plans.ts)", () => {
  it("intro ladder is $1/$2/$6, then $20/$60/$120", () => {
    expect([...INTRO_LADDER_USD]).toEqual([1, 2, 6]);
    expect([PLAN_PRICES.plus.monthly, PLAN_PRICES.pro.monthly, PLAN_PRICES.ultra.monthly]).toEqual([20, 60, 120]);
  });
  it("Egypt catalogue is exactly the approved fixed amounts", () => {
    const values = Object.values(EGYPT_PLAN_PRICES_EGP).flatMap((r) => Object.values(r));
    expect(new Set(values)).toEqual(ALLOWED_EGYPT_EGP);
  });
  it("country plan cards read Egypt from the fixed catalogue", () => {
    expect(plansFor("eg", "ar").map((p) => [p.price, p.currency])).toEqual([[350, "EGP"], [1050, "EGP"], [2100, "EGP"]]);
    expect(plansFor("us").map((p) => [p.price, p.currency])).toEqual([[20, "USD"], [60, "USD"], [120, "USD"]]);
    expect(pricingText("en", "eg")).toContain("EGP 350");
    expect(pricingText("ar", "eg")).toContain("350 جنيه");
  });
});

describe("generated pricing HTML: no FX Egypt amounts, no token numbers", () => {
  it.each(PAGE_LANGS)("landing + pricing (%s)", (lang) => {
    for (const mode of ["home", "pricing"] as const) {
      const html = buildLandingHtml({ lang, mode, appLink, seo: { origin, path: mode === "pricing" ? "/pricing" : `/${lang}` } });
      expectCleanPricing(`landing ${lang} ${mode}`, html);
    }
  });

  it.each(["en", "ar"] as const)("Egypt landing (%s) shows the fixed 350/1050/2100", (lang) => {
    const egypt = COUNTRIES.find((c) => c.code === "eg")!;
    const html = buildLandingHtml({ lang, country: egypt, appLink, seo: { origin, path: `/${lang}/eg` } });
    expectCleanPricing(`egypt landing ${lang}`, html);
    for (const amount of ["350", "1050", "2100"]) expect(normalizeDigits(html)).toContain(amount);
  });

  it("compare index + a comparison page", () => {
    expectCleanPricing("compare index", compareIndex(origin));
    expectCleanPricing("compare page", comparePage(TOOLS[0], origin));
  });

  it("guides index + a guide page", () => {
    expectCleanPricing("guides index", guidesIndex(origin));
    expectCleanPricing("guide page", guidePage(GUIDE_PAGES[0], origin));
  });

  it("country pages: Egypt (fixed local price) and France (USD)", async () => {
    const eg = await (await countryPageResponse(new Request(`${origin}/countries/egypt`), "egypt")).text();
    expectCleanPricing("country egypt", eg);
    expect(normalizeDigits(eg)).toContain("350");
    const fr = await (await countryPageResponse(new Request(`${origin}/countries/france`), "france")).text();
    expectCleanPricing("country france", fr);
  });

  it.each(["public/llms.txt", "public/llms-full.txt"])("%s (static AI-facing copy)", (f) => {
    const text = readFileSync(f, "utf8");
    expectCleanPricing(f, text);
    for (const amount of ["EGP 350", "EGP 1,050", "EGP 2,100"]) expect(text).toContain(amount);
  });
});

describe("pricing surface sources: amounts come from plans.ts, not literals", () => {
  const SURFACES = [
    "src/components/landing/buildLanding.ts",
    "src/components/landing/landingContent.ts",
    "src/components/landing/landingI18n.ts",
    "src/components/compare/buildCompare.ts",
    "src/components/guides/buildGuide.ts",
    "src/components/countries/shared.ts",
    "src/hooks/useLocalPlanPrices.ts",
    "src/pages/ceyo/CeyoSettings.tsx",
  ];
  const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it.each(SURFACES)("%s has no handwritten Egypt amount or token number", (f) => {
    const src = stripComments(readFileSync(f, "utf8"));
    expect(src, `${f}: literal EGP amount`).not.toMatch(/EGP\s*\d/);
    expect(src, `${f}: literal جنيه amount`).not.toMatch(/\d\s*جنيه/);
    expect(src, `${f}: literal token number`).not.toMatch(TOKEN_NUMBER);
    expect(src, `${f}: handwritten intro ladder`).not.toMatch(/\[\s*1\s*,\s*2\s*,\s*6\s*\]/);
  });
});
