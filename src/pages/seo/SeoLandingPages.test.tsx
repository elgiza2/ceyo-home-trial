import { describe, expect, it } from "vitest";
import { SEO_LANGS, SEO_PAGES, SEO_SLUGS, seoContent, seoPath } from "./SeoLandingPages";
import { buildLandingHtml } from "@/components/landing/buildLanding";

const html = (lang: (typeof SEO_LANGS)[number], slug: string) => {
  const c = seoContent(lang, slug);
  return buildLandingHtml({
    lang, appLink: (p) => `https://web.ceyo.si${p}`,
    seo: { origin: "https://ceyo.si", path: c.path,
      alternates: [...SEO_LANGS.map((l) => ({ hreflang: l, path: seoPath(l, slug) })),
        { hreflang: "x-default", path: seoPath("en", slug) }] },
    seoPage: c,
  });
};

describe("20 SEO landing pages x 10 languages (Dec 31)", () => {
  it("20 unique slugs, 200 localized paths, no /en duplicates", () => {
    expect(SEO_SLUGS).toHaveLength(20);
    expect(new Set(SEO_SLUGS).size).toBe(20);
    const paths = SEO_LANGS.flatMap((l) => SEO_SLUGS.map((slug) => seoPath(l, slug)));
    expect(new Set(paths).size).toBe(200);
    for (const p of paths) expect(p).not.toContain("/en/");
  });
  it("pricing copy never explains the secret intro price steps", () => {
    const ladder = /\$1\/\$2\/\$6|\$5\/\$10\/\$18|\$10\/\$20\/\$36|month four|الشهر الرابع/;
    for (const lang of SEO_LANGS)
      for (const p of SEO_PAGES) {
        const c = seoContent(lang, p.slug);
        expect(c.pricing, `${lang}/${p.slug} pricing`).not.toMatch(ladder);
        for (const [, a] of c.faq) expect(a, `${lang}/${p.slug} faq`).not.toMatch(ladder);
      }
    for (const lang of ["en", "ar"] as const)
      expect(html(lang, "personal-ai-assistant")).not.toMatch(ladder);
  });
  it("every language fully translated (no English repeat)", () => {
    for (const lang of SEO_LANGS.filter((l) => l !== "en"))
      for (const p of SEO_PAGES) {
        const c = seoContent(lang, p.slug);
        expect(c.title, `${lang}/${p.slug} title`).not.toBe(p.title);
        expect(c.h1, `${lang}/${p.slug} h1`).not.toBe(p.h1);
        expect(c.sections).toHaveLength(p.sections.length);
        expect(c.faq).toHaveLength(p.faq.length);
        expect(c.pricing).toContain("$1");
        expect(c.pricing).toContain("350");
      }
  });
  it.each(SEO_LANGS)("%s sample: main landing design, canonical, hreflang, schema", (lang) => {
    const out = html(lang, "personal-ai-assistant");
    const c = seoContent(lang, "personal-ai-assistant");
    expect(out).toContain('class="hero"'); // real main landing template
    expect(out).toContain(c.h1.replace(/&/g, "&amp;"));
    expect(out).toContain(`rel="canonical" href="https://ceyo.si${c.path}"`);
    for (const l of SEO_LANGS) expect(out).toContain(`hreflang="${l}"`);
    expect(out).toContain('hreflang="x-default"');
    expect(out).toContain('"@type":"WebPage"');
    expect(out).toContain('"@type":"FAQPage"');
    expect(out).toContain('"@type":"BreadcrumbList"');
    expect(out).not.toContain("SoftwareApplication");
    expect(out).toContain("utm_campaign=personal-ai-assistant");
    expect(out.toLowerCase()).not.toContain("trial");
    expect(out).not.toContain("haftana");
    expect((out.match(/<h1/g) ?? [])).toHaveLength(1);
  });
  it.each(SEO_LANGS)("%s: all sections localized, Start for $1 only, Ultra $120 footer pricing", (lang) => {
    const out = html(lang, "agentic-ai");
    // No English marketing-block fallback outside English pages.
    if (lang !== "en") {
      expect(out).not.toContain("Before and after: a chatbot that talks");
      expect(out).not.toContain("Real execution, not promises");
      expect(out).not.toContain("Comment CEYO and start");
      expect(out).not.toContain(">Research</a>");
      expect(out).not.toContain(">Subscription &amp; refunds</a>");
    }
    expect(out).not.toMatch(/first month[^<]{0,40}(one dollar|\$1)|أول شهر[^<]{0,30}دولار/);
    expect(out).not.toMatch(/Max[^<]{0,20}\$100|\$100\/mo/);
    expect(out).toContain("Ultra");
    expect(out).toContain("$120");
  });
});
