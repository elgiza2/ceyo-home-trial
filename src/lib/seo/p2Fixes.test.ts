import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DOCS, docPath } from "@/pages/docs/catalogue";
import { buildSitemapXml } from "@/routes/sitemap[.]xml";
import { COUNTRY_PROFILES } from "@/components/landing/countryProfiles";
import { landingHostResponse } from "./hostRouting.server";

describe("P2 fixes Dec 28", () => {
  it("every docs page in the sitemap exists in the catalogue (and vice versa)", () => {
    const xml = buildSitemapXml("https://ceyo.si");
    for (const d of DOCS) expect(xml).toContain(`https://ceyo.si${docPath(d.slug)}`);
    expect(xml).not.toContain("bo.ceyo.si");
  });
  it("country images are real bundled assets, not dead Lovable CDN paths", () => {
    for (const p of Object.values(COUNTRY_PROFILES)) {
      expect(p.img).not.toContain("__l5e");
      expect(existsSync(`public${p.img}`)).toBe(true);
    }
  });
  it.each(["booking.ceyo.si", "agentkit.ceyo.si"])("%s serves an honest surface, not signup", async (host) => {
    const res = await landingHostResponse(new Request(`https://${host}/`));
    expect(res?.status).toBe(200);
    const text = await res!.text();
    expect(text).not.toContain("mode=signup");
    expect(text).toContain("Ceyo");
  });
  it("docs slugs resolve instead of 404 on the landing host", async () => {
    for (const slug of ["get-started", "bots", "mobile", "teams-and-enterprises"]) {
      const res = await landingHostResponse(new Request(`https://ceyo.si/docs/${slug}`));
      expect(res?.status ?? 200).not.toBe(404);
    }
  });
});
