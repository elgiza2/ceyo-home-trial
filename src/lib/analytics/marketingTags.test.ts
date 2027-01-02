import { describe, expect, it } from "vitest";
import { marketingTagsScript, withMarketingTags } from "./marketingTags";
import { landingResponse } from "@/components/landing/serveLanding.server";

/** Static marketing pages bypass __root.tsx: they must carry the same
 * consent-gated GTM/Meta/Clarity loader + banner as the app shell. */
describe("marketingTags", () => {
  it("contains the exact app IDs, consent keys, DNT and WebView gates", () => {
    const s = marketingTagsScript();
    expect(s).toContain("GTM-NBZ77LRT");
    // GA4 single path (package option b): direct gtag.js for the new
    // property, consent-gated in the same loader; old GTM/Pixel untouched.
    expect(s).toContain("G-0GGDK28X15");
    expect(s).toContain('gtag/js?id=G-0GGDK28X15');
    expect(s).toContain("1474535754148962");
    expect(s).toContain("ythzqtrpnz");
    expect(s).toContain("megsy_cookies_accepted");
    expect(s).toContain("ceyo_analytics_consent");
    expect(s).toContain('navigator.doNotTrack==="1"');
    expect(s).toContain('"MegsyAndroid" in window');
    expect(s).toContain("ceyo-cookie-banner");
    expect(s).toContain("ceyo-cookie-accept");
    expect(s).toContain("ceyo-cookie-reject");
    // No double-fire if the app shell already loaded tags in this document.
    expect(s).toContain("window.fbq");
    expect(s).toContain('e.event==="gtm.js"');
  });

  it("withMarketingTags inserts once before </body> and is idempotent", () => {
    const html = "<html><body><h1>x</h1></body></html>";
    const once = withMarketingTags(html);
    expect(once).toContain("GTM-NBZ77LRT");
    expect(once.indexOf("GTM-NBZ77LRT")).toBeLessThan(once.indexOf("</body>"));
    expect(withMarketingTags(once)).toBe(once);
    expect(once.match(/GTM-NBZ77LRT/g)).toHaveLength(1);
  });

  it("served landing + pricing HTML carry tags and the consent banner script", async () => {
    for (const res of [
      landingResponse(new Request("https://ceyo.si/"), { lang: "en", root: true }),
      landingResponse(new Request("https://ceyo.si/pricing"), { lang: "en", mode: "pricing", canonicalPath: "/pricing" }),
      landingResponse(new Request("https://ceyo.si/ar"), { lang: "ar" }),
    ]) {
      const html = await res.text();
      expect(html).toContain("GTM-NBZ77LRT");
      expect(html).toContain("G-0GGDK28X15");
      expect(html).toContain("1474535754148962");
      expect(html).toContain("ythzqtrpnz");
      expect(html).toContain("ceyo-cookie-banner");
      expect(html.match(/GTM-NBZ77LRT/g)).toHaveLength(1);
    }
  });
});
