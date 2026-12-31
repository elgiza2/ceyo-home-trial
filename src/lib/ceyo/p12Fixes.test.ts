// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildLandingHtml } from "@/components/landing/buildLanding";
import { signupPathFromSearch, plansPathFromSearch } from "../welcomeGate";
const read=(p:string)=>readFileSync(p,"utf8");
const appLink=(p:string)=>`https://web.ceyo.si${p}`;
describe("P12",()=>{
 it("sign in, toggles, kashier, refund faq, unified subscribe",()=>{
  for(const mode of [undefined,"pricing"] as const){const h=buildLandingHtml({lang:"en",mode,appLink});
   expect(h).toContain("Sign in"); expect(h).toContain("https://web.ceyo.si/auth?mode=signin");
   expect(h).toContain('data-set-interval="yearly"'); expect(h).not.toContain("data-set-region");
   expect(h).not.toContain("Global · USD"); expect(h).not.toContain("Egypt · EGP");
   expect(h).toContain("Payments via Kashier"); expect(h).toContain("What is the refund policy?");
   expect(h).toContain("reviewed manually, case by case");
   // Start opens signup directly; only pricing Subscribe buttons open checkout.
   expect(h).toContain("https://web.ceyo.si/auth?mode=signup");
   if(mode==="pricing") expect(h).toContain("web.ceyo.si/checkout?tier=plus&amp;interval=monthly");
   else expect(h).not.toContain('href="https://web.ceyo.si/checkout');
   expect(h).toContain("$199"); expect(h).toContain("EGP 21,000"); expect(h).not.toContain("//ceyo.si/welcome");
  }});
 it("arabic + egypt default region eg",()=>{
  const h=buildLandingHtml({lang:"ar",appLink}); expect(h).toContain("تسجيل الدخول"); expect(h).toContain("سنوي"); expect(h).toContain("سياسة الاسترداد");
 });
 it("region survives welcome hop",()=>{
  expect(signupPathFromSearch("?plan=plus&interval=yearly&region=eg")).toContain("region=eg");
  expect(plansPathFromSearch("?plan=plus&interval=yearly&region=eg")).toBe("/checkout?tier=plus&interval=yearly");
  expect(read("src/lib/payments/billingRegion.ts")).toContain('get("region")');
 });
 it("no grey band/skeleton, arabic fonts first paint",()=>{
  const t=read("src/components/landing/ceyo-landing.html");
  expect(t).toContain(".band{background:var(--paper)}"); expect(t).toContain("Readex+Pro"); expect(t).toContain("Cairo");
  expect(read("src/routes/__root.tsx")).not.toContain("rgba(127,127,127,.22)");
 });
});
