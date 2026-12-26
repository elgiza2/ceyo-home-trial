import { describe, expect, it } from "vitest";
import { EGYPT_PLAN_PRICES_EGP, INTRO_LADDERS_USD, PLAN_PRICES } from "./plans";
import { buildLandingHtml } from "@/components/landing/buildLanding";
import { landingResponse } from "@/components/landing/serveLanding.server";
import { homePathFromSearch, plansPathFromSearch, signupPathFromSearch } from "@/lib/welcomeGate";

/** Dec 26, 2026: live prices flipped between four different sets in four
 * hours and UTM/fbclid vanished after Start. One source (plans.ts) and
 * attribution preserved on every hop, locked by these tests. */
describe("prices: one source, approved values only", () => {
  it("catalogue is exactly the approved ladder", () => {
    expect(PLAN_PRICES).toEqual({
      plus: { monthly: 20, yearly: 199 },
      pro: { monthly: 60, yearly: 599 },
      ultra: { monthly: 120, yearly: 999 },
    });
    expect(INTRO_LADDERS_USD).toEqual({ plus: [1, 2, 6], pro: [5, 10, 18], ultra: [10, 20, 36] });
    expect(EGYPT_PLAN_PRICES_EGP).toEqual({
      plus: { monthly: 350, yearly: 3500 },
      pro: { monthly: 1050, yearly: 10500 },
      ultra: { monthly: 2100, yearly: 21000 },
    });
  });
  it("landing/pricing html shows approved prices and none of the flipped sets", () => {
    const html = buildLandingHtml({ lang: "en", mode: "pricing", appLink: (p) => `https://web.ceyo.si${p}` });
    for (const ok of ["$20", "$60", "$120", "$1, $2, $6", "$5, $10, $18", "$10, $20, $36", "Free to start"])
      expect(html).toContain(ok);
    for (const bad of ["$1.99", "$6.99", "$2.99", "$9.99", "$5.99", "$19.99", "$69.99", "$99.99", "$4.5", "$13.5", "$26.5", "$22", "$72", "$144"])
      expect(html).not.toContain(bad);
  });
});

describe("UTM/fbclid survive every hop", () => {
  const search = "?utm_source=facebook&utm_campaign=launch&fbclid=fb123&email=a@b.com";
  it("welcome → signup, plans and signed-in home keep attribution, drop email", () => {
    for (const path of [signupPathFromSearch(search), plansPathFromSearch(`?plan=plus${search.replace("?", "&")}`) ?? "", homePathFromSearch(search)]) {
      expect(path).toContain("utm_source=facebook");
      expect(path).toContain("fbclid=fb123");
      expect(path).not.toContain("a%40b.com");
    }
  });
  it("per-visitor landing html is never shared-cached", async () => {
    const tagged = landingResponse(new Request(`https://ceyo.si/${search}`), { lang: "en", root: true });
    expect(tagged.headers.get("Cache-Control")).toContain("no-store");
    expect(await tagged.text()).toContain("fbclid=fb123");
    const plain = landingResponse(new Request("https://ceyo.si/"), { lang: "en", root: true });
    expect(plain.headers.get("Cache-Control")).toContain("public");
  });
});
