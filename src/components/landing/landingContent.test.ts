import { describe, expect, it } from "vitest";
import { LANDING_COPY, detectLandingLang } from "./landingContent";

describe("LANDING_COPY", () => {
  it("has English and Arabic copy", () => {
    expect(Object.keys(LANDING_COPY).sort()).toEqual(["ar", "en"]);
  });
  it("English and Arabic share the same text keys", () => {
    expect(Object.keys(LANDING_COPY.ar.text).sort()).toEqual(Object.keys(LANDING_COPY.en.text).sort());
  });
  it.each(Object.keys(LANDING_COPY.en.text))("en text key %s is non-empty", (k) => {
    expect(LANDING_COPY.en.text[k].trim().length).toBeGreaterThan(0);
    expect(LANDING_COPY.ar.text[k].trim().length).toBeGreaterThan(0);
  });
  it("English hero copy mentions a team of bots", () => {
    expect(LANDING_COPY.en.text.heroEyebrow).toBe("Much more than an AI agent");
    expect(LANDING_COPY.en.text.heroBody).toContain("team of bots");
    expect(LANDING_COPY.en.text.startCta).toBe("Start with Ceyo");
  });
  it("Arabic hero copy is RTL Arabic", () => {
    expect(LANDING_COPY.ar.text.heroEyebrow).toContain("روبوتات");
    expect(LANDING_COPY.ar.text.startCta).toBe("ابدأ مع Ceyo");
  });
  it("English has 9 story rows and 12 FAQs", () => {
    expect(LANDING_COPY.en.rows).toHaveLength(9);
    expect(LANDING_COPY.en.faqs).toHaveLength(12);
  });
  it("Arabic has 5 story rows and 10 FAQs", () => {
    expect(LANDING_COPY.ar.rows).toHaveLength(5);
    expect(LANDING_COPY.ar.faqs).toHaveLength(10);
  });
  it.each(LANDING_COPY.en.rows.map((r) => [r.title, r.color]))(
    "en row %s has a body and a known colour",
    (title, color) => {
      const row = LANDING_COPY.en.rows.find((r) => r.title === title)!;
      expect(row.body.length).toBeGreaterThan(10);
      expect(["ocean", "aurora", "mint", "ember", "sun"]).toContain(color);
    },
  );
  it.each(LANDING_COPY.en.faqs.map((f) => [f.q]))("en FAQ %s has an answer", (q) => {
    const faq = LANDING_COPY.en.faqs.find((f) => f.q === q)!;
    expect(faq.a.length).toBeGreaterThan(10);
  });
  it("free-plan FAQ states the $20/$60/$120 prices", () => {
    const faq = LANDING_COPY.en.faqs.find((f) => f.q === "Is it free?")!;
    expect(faq.a).toContain("$20");
    expect(faq.a).toContain("$60");
    expect(faq.a).toContain("$120");
    expect(faq.a).not.toContain("50,000");
  });
  it("language toggle label points at the other language", () => {
    expect(LANDING_COPY.en.text.language).toBe("العربية");
    expect(LANDING_COPY.ar.text.language).toBe("English");
  });
});

describe("detectLandingLang", () => {
  // Precedence: ?lang= query, then a saved choice, then the device language.
  it.each([
    [null, null, undefined, "en"],
    ["ar", null, undefined, "ar"],
    [null, "?lang=ar", undefined, "ar"],
    ["en", "?lang=ar", "ar", "ar"],
    [null, null, "ar-EG", "ar"],
    [null, null, "en-US", "en"],
    ["en", null, "ar-EG", "en"],
  ])("saved=%s query=%s device=%s -> %s", (saved, query, device, expected) => {
    expect(detectLandingLang(saved, query, device)).toBe(expected);
  });
});
