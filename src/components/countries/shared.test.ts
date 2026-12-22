import { describe, expect, it } from "vitest";
import {
  PLANS, dailyTokensText, doc, esc, faqList, flagAccent, fontLink, footer,
  cleanCountryData, headline, img, mix, pageHead, plansFor, pricingText, scriptFont, startFreeText, ui,
  type CountryData, type Ctx,
} from "./shared";

const base = (): CountryData => ({
  code: "eg", lang: "ar", name: "مصر", nameEn: "Egypt", nameAr: "مصر",
  city: "Cairo", dir: "rtl", flag: ["#ce1126", "#ffffff", "#000000"],
  title: "Ceyo in Egypt", description: "Bots for Egypt", eyebrow: "Eyebrow",
  h1: "Bots for Egypt today", accent: "Egypt", sub: "sub", audience: "aud",
  manifesto: "man", uses: [{ t: "Use", d: "does" }], steps: [{ t: "Step", d: "do" }],
  chapters: [{ k: "c1", t: "Ch", d: "desc" }], highlights: ["fast"],
  faq: [{ q: "What?", a: "This." }, { q: "Why?", a: "Because." }],
  landmarks: [{ name: "Pyramids", wiki: "https://en.wikipedia.org/wiki/Giza" }],
  images: [{ src: "/img1.jpg", alt: "one" }, { src: "/img2.jpg", alt: "two" }],
  ui: { features: "الميزات", pricing: "الأسعار" },
});
const ctx = (): Ctx => ({
  d: base(), signup: (plan) => `/auth?plan=${plan ?? "free"}`,
  head: "<title>x</title>", script: "sans-serif", links: "<nav>links</nav>",
});

describe("esc", () => {
  it.each([
    ["a&b", "a&amp;b"], ["<tag>", "&lt;tag&gt;"], ['say "hi"', "say &quot;hi&quot;"],
    ["it's", "it&#39;s"], ["plain", "plain"], ["", ""], ["<a href=\"x\">&</a>", "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;"],
  ])("escapes %s to %s", (input, expected) => {
    expect(esc(input)).toBe(expected);
  });
  it("stringifies null/undefined as empty", () => {
    expect(esc(null)).toBe("");
    expect(esc(undefined)).toBe("");
    expect(esc(42)).toBe("42");
  });
});

describe("img / ui helpers", () => {
  it("returns the image at the index", () => {
    expect(img(base(), 0)).toEqual({ src: "/img1.jpg", alt: "one" });
    expect(img(base(), 1).src).toBe("/img2.jpg");
  });
  it("wraps the index around the image list", () => {
    expect(img(base(), 2).src).toBe("/img1.jpg");
    expect(img(base(), 5).src).toBe("/img2.jpg");
  });
  it("falls back when there are no images", () => {
    const d = base(); d.images = [];
    expect(img(d, 0)).toEqual({ src: "", alt: "مصر" });
  });
  it("ui returns the stored string or the fallback", () => {
    expect(ui(base(), "features", "Features")).toBe("الميزات");
    expect(ui(base(), "missing", "Fallback")).toBe("Fallback");
  });
});

describe("headline", () => {
  it("wraps the accent word in <em>", () => {
    expect(headline(base())).toBe("Bots for <em>Egypt</em> today");
  });
  it("uses a custom tag", () => {
    expect(headline(base(), "strong")).toContain("<strong>Egypt</strong>");
  });
  it("returns the plain headline when the accent is absent", () => {
    const d = base(); d.accent = "Mars";
    expect(headline(d)).toBe("Bots for Egypt today");
  });
  it("escapes headline content", () => {
    const d = base(); d.h1 = "A <b> & B"; d.accent = "";
    expect(headline(d)).toBe("A &lt;b&gt; &amp; B");
  });
});

describe("PLANS", () => {
  it("has plus, pro, ultra in order with no unproven popular claim", () => {
    expect(PLANS.map((p) => p.tier)).toEqual(["plus", "pro", "ultra"]);
    expect(PLANS.map((p) => p.name)).toEqual(["Plus", "Pro", "Ultra"]);
    expect(PLANS.map((p) => p.popular)).toEqual([false, false, false]);
  });
  it("has positive prices and honest per-tier features", () => {
    for (const p of PLANS) {
      expect(p.price).toBeGreaterThan(0);
      expect(p.feature).toContain("browser minutes");
    }
  });
  it("prices increase with tier", () => {
    expect(PLANS[0].price).toBeLessThan(PLANS[1].price);
    expect(PLANS[1].price).toBeLessThan(PLANS[2].price);
  });
});

describe("dailyTokensText / startFreeText", () => {
  it("never shows token numbers publicly", () => {
    expect(dailyTokensText("en", 1000000)).toBe("");
  });
  it.each([
    ["en", "Start free"], ["ar", "ابدأ مجانًا"], ["fr", "Commencer gratuitement"],
    ["de", "Kostenlos starten"], ["ja", "無料で始める"], ["xx", "Start free"],
  ])("startFreeText(%s) is %s", (lang, expected) => {
    expect(startFreeText(lang)).toBe(expected);
  });
});

describe("scriptFont", () => {
  it.each([
    ["ar", "eg", "Noto Sans Arabic"], ["fa", "ir", "Noto Sans Arabic"],
    ["he", "il", "Noto Sans Hebrew"], ["ja", "jp", "Noto Sans JP"],
    ["th", "th", "Noto Sans Thai"], ["en", "us", null],
  ])("scriptFont(%s) family is %s", (lang, code, family) => {
    const r = scriptFont(lang, code);
    expect(r.family).toBe(family);
    expect(r.stack).toContain("Noto Sans");
  });
  it("uses TC for Taiwan and SC for other Chinese", () => {
    expect(scriptFont("zh", "tw").family).toBe("Noto Sans TC");
    expect(scriptFont("zh", "cn").family).toBe("Noto Sans SC");
  });
  it("quotes the family in the stack when present", () => {
    expect(scriptFont("ar", "eg").stack).toContain('"Noto Sans Arabic",');
  });
});

describe("fontLink", () => {
  it("builds a Google Fonts link with preconnects", () => {
    const out = fontLink(["Noto+Sans+Arabic:wght@400;700"]);
    expect(out).toContain("fonts.googleapis.com");
    expect(out).toContain("family=Noto+Sans+Arabic:wght@400;700");
    expect(out).toContain("display=swap");
  });
  it("joins several families", () => {
    expect(fontLink(["A", "B"]).match(/family=/g)).toHaveLength(2);
  });
});

describe("mix / flagAccent", () => {
  it.each([
    ["#000000", "#ffffff", 0, "#000000"],
    ["#000000", "#ffffff", 1, "#ffffff"],
    ["#000000", "#ffffff", 0.5, "#808080"],
    ["#ff0000", "#0000ff", 0.5, "#800080"],
  ])("mix(%s, %s, %s) is %s", (a, b, t, expected) => {
    expect(mix(a, b, t)).toBe(expected);
  });
  it("flagAccent picks the first usable flag colour", () => {
    const r = flagAccent(base());
    expect(r.a).toBe("#ce1126");
  });
  it("flagAccent skips near-white and near-black", () => {
    const d = base(); d.flag = ["#ffffff", "#000000", "#007a3d"];
    expect(flagAccent(d).a).toBe("#007a3d");
  });
  it("flagAccent falls back when nothing is usable", () => {
    const d = base(); d.flag = ["#ffffff"];
    expect(flagAccent(d)).toEqual({ a: "#5b7cf0", b: "#5b7cf0" });
    expect(flagAccent(d, "#123456").a).toBe("#123456");
  });
  it("flagAccent returns two colours", () => {
    const d = base(); d.flag = ["#ce1126"];
    expect(flagAccent(d).b).toBe("#ce1126");
  });
});

describe("pageHead / faqList / doc / footer", () => {
  it("pageHead includes title, description, canonical and JSON-LD", () => {
    const out = pageHead(base(), "https://ceyo.si", "/countries/egypt", null);
    expect(out).toContain("<title>Ceyo in Egypt</title>");
    expect(out).toContain('href="https://ceyo.si/countries/egypt"');
    expect(out).toContain("SoftwareApplication");
    expect(out).toContain("FAQPage");
    expect(out).toContain("BreadcrumbList");
    expect(out).toContain("og:image");
    expect(out).toContain('property="og:image:alt" content="one"');
    expect(out).not.toContain('name="robots"');
  });
  it("pageHead noindexes non-market countries and drops hreflang", () => {
    const d = base(); d.code = "jp"; d.lang = "ja";
    const out = pageHead(d, "https://ceyo.si", "/countries/japan", null);
    expect(out).toContain('<meta name="robots" content="noindex,follow">');
    expect(out).not.toContain("hreflang=");
    expect(out).toContain('rel="canonical" href="https://ceyo.si/countries/japan"');
  });
  it("pageHead omits the font link without a script family", () => {
    expect(pageHead(base(), "https://ceyo.si", "/x", null)).not.toContain("fonts.googleapis");
  });
  it("pageHead adds the font link with a script family", () => {
    expect(pageHead(base(), "https://ceyo.si", "/x", "Noto Sans Arabic")).toContain("fonts.googleapis.com/css2?family=Noto+Sans+Arabic");
  });
  it("faqList renders each Q&A as details", () => {
    const out = faqList(base());
    expect(out).toContain("<details><summary>What?</summary><p>This.</p></details>");
    expect(out).toContain("Why?");
    expect(faqList(base(), "custom")).toContain('class="custom"');
  });
  it("doc wraps body in a full HTML document with rtl for Arabic", () => {
    const out = doc(ctx(), "body{color:red}", "<p>hi</p>");
    expect(out.startsWith("<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\">")).toBe(true);
    expect(out).toContain("<style>body{color:red}");
    expect(out).toContain("ceyo-skip");
    expect(out).toContain("<p>hi</p>");
    expect(out).toContain("IntersectionObserver");
  });
  it("doc uses ltr for ltr countries", () => {
    const c = ctx(); c.d.dir = "ltr"; c.d.lang = "en";
    expect(doc(c, "", "")).toContain('dir="ltr"');
  });
  it("footer links features, pricing, faq, compare, privacy and terms", () => {
    const out = footer(ctx());
    expect(out).toContain("الميزات");
    expect(out).toContain("#pricing");
    expect(out).toContain("/compare");
    expect(out).toContain("/privacy");
    expect(out).toContain("/terms");
    expect(out).toContain("© 2026 Ceyo");
    expect(out).toContain("<nav>links</nav>");
  });
});

describe("cleanCountryData (SEO pricing truth)", () => {
  it("replaces stale token/trial copy in faq, steps and ui with correct pricing", () => {
    const d = base();
    d.faq = [{ q: "الأسعار؟", a: "الباقة المجانية بتديك توكن في اليوم. Plus ، وPro توكن في اليوم." }];
    d.steps = [{ t: "Plan", d: "Start your 3-day free trial with up to daily tokens." }];
    d.ui = { pricingBody: "3-day free trial, 50,000 tokens a day", ctaBody: "ابدأ تجربة 3 أيام" };
    const out = cleanCountryData(d);
    expect(out.faq[0].a).toBe(pricingText("ar", "eg"));
    expect(out.steps[0].d).toBe(pricingText("ar", "eg"));
    expect(out.ui.pricingBody).toBe(pricingText("ar", "eg"));
    expect(JSON.stringify(out)).not.toMatch(/3-day|tokens a day|توكن في اليوم/);
  });
  it("also cleans description, sub, uses and chapters (meta/JSON-LD leak)", () => {
    const d = base();
    d.description = "Start your three-day free trial with 50,000 tokens.";
    d.sub = "250k tokens a day on Pro.";
    d.uses = [{ t: "Work", d: "Begin a 3-day trial today." }];
    d.chapters = [{ k: "1", t: "Day one", d: "Up to daily tokens included." }];
    const out = cleanCountryData(d);
    expect(JSON.stringify(out)).not.toMatch(/three-day|3-day|\d[\d,]*\s*(k\s*)?tokens/i);
    expect(out.description).toBe(pricingText(d.lang, d.code));
    expect(out.code).toBe(d.code);
    expect(out.images).toEqual(d.images);
  });
  it("cleans the cancelled trial / token copy in other languages too", () => {
    const d = base(); d.code = "ad"; d.lang = "ca";
    d.description = "Prova gratuïta de 3 dies.";
    d.steps = [{ t: "Comença", d: "Inicia la prova de 3 dies amb fins a 1.000.000 de tokens diaris vinculant una targeta." }];
    d.faq = [{ q: "Preus?", a: "Plus , Pro i Ultra tokens per dia" }];
    d.ui = { pricingBody: "Essai gratuit de 3 jours", ctaBody: "3天免费试用", stepsTitle: "Get Started in 3 Simple Steps" };
    d.uses = [{ t: "Web3 monitoring", d: "Track wallets in 3 steps." }];
    const out = cleanCountryData(d);
    expect(out.description).toBe(pricingText("ca", "ad"));
    expect(out.steps[0].d).toBe(pricingText("ca", "ad"));
    expect(out.faq[0].a).toBe(pricingText("ca", "ad"));
    expect(out.ui.pricingBody).toBe(pricingText("ca", "ad"));
    expect(out.ui.ctaBody).toBe(pricingText("ca", "ad"));
    // Legitimate "3 steps" / Web3 copy is not stale pricing and stays.
    expect(out.ui.stepsTitle).toBe("Get Started in 3 Simple Steps");
    expect(out.uses[0]).toEqual({ t: "Web3 monitoring", d: "Track wallets in 3 steps." });
  });
  it("rewrites phone-call and separate-computer claims, keeps the user's own computer", () => {
    const d = base(); d.code = "nz"; d.lang = "en";
    d.description = "Automate research, coding, calls, and workflows. Each bot gets its own cloud computer, answering calls 24/7.";
    d.sub = "Bots keep working when your computer or phone is off.";
    d.highlights = ["Computadora aislada en la nube 24/7", "Izolovani cloud računar 24/7"];
    const out = cleanCountryData(d);
    expect(out.description).not.toMatch(/answering calls|own cloud computer|, calls,/i);
    expect(out.description).toContain("cloud workspace");
    expect(out.sub).toBe(d.sub);
    expect(out.highlights[0]).toContain("Espacio de trabajo en la nube");
    expect(out.highlights[1]).not.toMatch(/računar/i);
  });
  it("treats the 000 stripper remnant as stale pricing, not a population figure", () => {
    const d = base(); d.code = "ad"; d.lang = "ca";
    d.steps = [{ t: "Comença", d: "Free to start, no card. 000." }];
    d.sub = "Andorra has 500,000 visitors a year.";
    const out = cleanCountryData(d);
    expect(out.steps[0].d).toBe(pricingText("ca", "ad"));
    expect(out.sub).toBe(d.sub);
  });
  it("leaves clean copy untouched and falls back to English pricing", () => {
    const d = base(); d.lang = "xx";
    expect(cleanCountryData(d).faq[0].a).toBe("This.");
    expect(pricingText("xx")).toContain("Free to start, no card");
    expect(pricingText("en")).toContain("$20");
  });
});

describe("Egypt fixed local pricing (EGP 350)", () => {
  it("plansFor('eg') is 350/1050/2100 EGP, other countries stay USD", () => {
    expect(plansFor("eg", "ar").map((p) => [p.price, p.currency, p.display])).toEqual([
      [350, "EGP", "350 جنيه"], [1050, "EGP", "1050 جنيه"], [2100, "EGP", "2100 جنيه"],
    ]);
    expect(plansFor("us").map((p) => p.display)).toEqual(["$20", "$60", "$120"]);
    expect(PLANS.map((p) => p.price)).toEqual([20, 60, 120]);
  });
  it("Egypt pageHead offers and pricing text state EGP 350, never USD", () => {
    const head = pageHead(base(), "https://ceyo.si", "/countries/egypt", null);
    expect(head).toContain('"price":350');
    expect(head).toContain('"priceCurrency":"EGP"');
    expect(pricingText("ar", "eg")).toContain("350 جنيه");
    expect(pricingText("en", "eg")).toContain("EGP 350");
    expect(cleanCountryData(base()).ui.pricingBody).toContain("350 جنيه");
  });
  it("footer brands Ceyo by Megsy", () => {
    expect(footer(ctx())).toContain("© 2026 Ceyo by Megsy");
  });
});
