import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LANDING_PAGE_QUALITY_PROMPT,
  assessPageQuality,
  detectPageIntent,
  fixCtaLabels,
  fixDocumentLinks,
  fixHtmlLinks,
  fixLinkTarget,
  polishGeneratedPage,
} from "./pageQuality";
import { extraTools } from "./extraTools.server";
import { agentPrompt } from "./prompt";

const coffeePage = `<html><head><title>قهوة مختصة</title></head><body>
<h1>Fresh coffee beans, roasted weekly</h1>
<p>Our coffee product ships with delivery across Egypt. Price: 450 EGP per bag, discount on bundles.</p>
<a class="cta" href="#order">Book</a>
<button>Book now</button>
<a href="hello@coffeeshop.example.com">hello@coffeeshop.example.com</a>
<a href="emails">Email us</a>
</body></html>`;

describe("CTA intent", () => {
  it("coffee product page: Book becomes Buy (the reported defect)", () => {
    const { html, intent, changed } = fixCtaLabels(coffeePage, "Coffee");
    expect(intent).toBe("purchase");
    expect(changed).toBe(true);
    expect(html).toContain(">Buy</a>");
    expect(html).toContain(">Buy now</button>");
    expect(html).not.toMatch(/>Book( now)?</);
  });

  it("Arabic product page: احجز becomes اشتري الآن", () => {
    const page = `<body><h1>قهوة مختصة</h1><p>منتج قهوة مع توصيل وشحن، السعر 450 جنيه وعرض خصم</p><a href="#x">احجز الآن</a></body>`;
    const { html, intent } = fixCtaLabels(page);
    expect(intent).toBe("purchase");
    expect(html).toContain(">اشتري الآن</a>");
  });

  it("hotel/appointment pages keep Book, and a stray Buy becomes Book", () => {
    const hotel = `<body><h1>Seaside Hotel</h1><p>Book a room or suite for your stay, check-in from 2pm, two nights minimum.</p><a href="#r">Book now</a><a href="#r">Buy</a></body>`;
    const { html, intent } = fixCtaLabels(hotel);
    expect(intent).toBe("booking");
    expect(html).toContain(">Book now</a>");
    expect(html).toContain(">Book</a>");
    expect(html).not.toContain(">Buy</a>");
  });

  it("descriptive labels and ambiguous pages are left alone", () => {
    const mixed = `<body><h1>Café & Hotel</h1><p>coffee and rooms</p><a href="#t">Book a table</a></body>`;
    expect(fixCtaLabels(mixed).html).toContain(">Book a table</a>");
    expect(detectPageIntent("welcome to our page")).toBe("other");
    const plain = `<body><h1>Hello</h1><a href="#x">Book</a></body>`;
    expect(fixCtaLabels(plain).changed).toBe(false);
  });

  it("fixes submit-button values too", () => {
    const page = `<body><p>coffee shop product price delivery</p><input type="submit" value="Book"></body>`;
    expect(fixCtaLabels(page).html).toContain('value="Buy"');
  });
});

describe("email and broken links", () => {
  it("raw address href becomes an encoded mailto", () => {
    expect(fixHtmlLinks(`<a href="hello@shop.example.com">mail</a>`).html)
      .toContain('href="mailto:hello@shop.example.com"');
    expect(fixLinkTarget("mailto: hello@shop.example.com?subject=Hi there&body=I want coffee"))
      .toBe("mailto:hello@shop.example.com?subject=Hi%20there&body=I%20want%20coffee");
    expect(fixLinkTarget("emails:hello@shop.example.com")).toBe("mailto:hello@shop.example.com");
  });

  it('href="emails" recovers the address from the label, else unwraps to plain text', () => {
    expect(fixHtmlLinks(`<a href="emails">hello@shop.example.com</a>`).html)
      .toContain('href="mailto:hello@shop.example.com"');
    const unwrapped = fixHtmlLinks(`<p><a href="emails">Email us</a></p>`);
    expect(unwrapped.html).toBe("<p>Email us</p>");
    expect(fixHtmlLinks(`<a href="mailto:not-an-email">x</a>`).html).toBe("x");
    expect(fixHtmlLinks(`<a href="javascript:alert(1)">x</a>`).html).toBe("x");
  });

  it("validates and normalizes other URLs", () => {
    expect(fixLinkTarget("https://wa.me/+20 100 123 4567")).toBe("https://wa.me/201001234567");
    expect(fixLinkTarget("tel:+20 100-123-4567")).toBe("tel:+201001234567");
    expect(fixLinkTarget("https://example.com/my page")).toBe("https://example.com/my%20page");
    expect(fixLinkTarget("#pricing")).toBe("#pricing");
    expect(fixLinkTarget("https://nodot")).toBeNull();
    const good = `<a href="mailto:hello@shop.example.com?subject=Hi%20there">mail</a>`;
    expect(fixHtmlLinks(good)).toEqual({ html: good, changed: false });
  });

  it("document output: markdown email links fixed, broken ones unwrapped, plain text stays plain", () => {
    const doc = [
      "Contact [us](hello@shop.example.com) or [email](emails).",
      "Order: [buy](mailto:hello@shop.example.com?subject=Coffee order)",
      "Plain address hello@shop.example.com stays as text.",
      "Site: [shop](https://example.com/coffee)",
    ].join("\n");
    const { content, changed } = fixDocumentLinks(doc);
    expect(changed).toBe(true);
    expect(content).toContain("[us](mailto:hello@shop.example.com)");
    expect(content).toContain("or email.");
    expect(content).toContain("[buy](mailto:hello@shop.example.com?subject=Coffee%20order)");
    expect(content).toContain("Plain address hello@shop.example.com stays as text.");
    expect(content).toContain("[shop](https://example.com/coffee)");
    expect(content).not.toContain("(emails)");
  });
});

describe("page quality polish", () => {
  it("thin coffee page gains shell, viewport, polish CSS, footer, Buy CTA and mailto", () => {
    const { html, intent, fixes, missing } = polishGeneratedPage(coffeePage, "Coffee Shop");
    expect(intent).toBe("purchase");
    expect(html).toMatch(/^<!doctype html>/i);
    expect(html).toContain('name="viewport"');
    expect(html).toContain("data-ceyo-polish");
    expect(html).toContain("@media (max-width:640px)");
    expect(html).toContain("<footer");
    expect(html).toContain(">Buy</a>");
    expect(html).toContain('href="mailto:hello@coffeeshop.example.com"');
    expect(html).not.toContain('href="emails"');
    expect(fixes).toEqual(expect.arrayContaining(["cta-purchase", "links", "polish-css", "footer"]));
    // Sections only the model can write are reported, not invented.
    expect(missing).toContain("testimonials or FAQ");
    expect(missing).not.toContain("footer");
    expect(missing).not.toContain("responsive viewport");
  });

  it("Arabic page gets lang/dir rtl; a complete page reports nothing missing", () => {
    const arabic = polishGeneratedPage(`<body><h1>قهوة</h1><p>منتج مع توصيل</p></body>`, "قهوة");
    expect(arabic.html).toContain('lang="ar"');
    expect(arabic.html).toContain('dir="rtl"');
    const complete = `<!doctype html><html lang="en"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1"><title>Coffee</title>
      <style>${"body{color:#111} ".repeat(60)} @media (max-width:640px){h1{font-size:2rem}}</style></head>
      <body><header><h1>Coffee</h1></header><section><h2>Features</h2><h3>Fresh</h3></section>
      <section><h2>Pricing</h2><p>$20</p></section><section><h2>FAQ</h2></section>
      <footer>hello@shop.example.com</footer></body></html>`;
    expect(assessPageQuality(complete).missing).toEqual([]);
    expect(polishGeneratedPage(complete, "Coffee").html).not.toContain("data-ceyo-polish");
  });

  it("prompt and tool description carry the quality bar, CTA and mailto rules", () => {
    expect(LANDING_PAGE_QUALITY_PROMPT).toMatch(/hero/i);
    expect(LANDING_PAGE_QUALITY_PROMPT).toMatch(/pricing/i);
    expect(LANDING_PAGE_QUALITY_PROMPT).toMatch(/testimonials or an FAQ/i);
    expect(LANDING_PAGE_QUALITY_PROMPT).toContain("اشتري");
    expect(LANDING_PAGE_QUALITY_PROMPT).toContain("mailto:");
    expect(agentPrompt("Bot")).toContain("NEVER \"Book\"");
    const publish = extraTools({ db: {} as never, userId: "u1" }).find((t) => t.name === "publish_website")!;
    const description = (publish.def as { function: { description: string } }).function.description;
    expect(description).toContain("NEVER Book");
    expect(description).toContain("mailto:hello@example.com?subject=Hello%20there");
    expect(description).toMatch(/testimonials or FAQ/i);
  });
});

describe("publish_website wiring", () => {
  afterEach(() => vi.restoreAllMocks());

  it("persists the repaired page, not the raw model HTML", async () => {
    let inserted: Record<string, unknown> | null = null;
    const db = {
      from: () => ({
        insert: (row: Record<string, unknown>) => {
          inserted = row;
          return { select: () => ({ single: async () => ({ data: { id: "00000000-0000-4000-8000-000000000001" }, error: null }) }) };
        },
      }),
    };
    vi.stubGlobal("fetch", vi.fn(async () => new Response("ok", { status: 200 })));
    const publish = extraTools({ db: db as never, userId: "u1", preApproved: true }).find((t) => t.name === "publish_website")!;
    const out = JSON.parse(await publish.run({ title: "Coffee Shop", html: coffeePage }));
    expect(out.published).toBe(true);
    expect(out.fixes_applied).toEqual(expect.arrayContaining(["cta-purchase", "links"]));
    expect(out.missing_sections).toContain("testimonials or FAQ");
    expect(out.note).toMatch(/republish ONCE/i);
    const saved = String(inserted!.content);
    expect(saved).toContain(">Buy</a>");
    expect(saved).not.toMatch(/>Book( now)?</);
    expect(saved).toContain('href="mailto:hello@coffeeshop.example.com"');
    expect(saved).not.toContain('href="emails"');
    expect(saved).toContain('name="viewport"');
  });
});
