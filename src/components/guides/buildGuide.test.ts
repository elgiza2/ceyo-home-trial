import { describe, it, expect } from "vitest";
import { GUIDE_PAGES, guidePage } from "./buildGuide";
const strip=(h:string)=>h.replace(/<script[\s\S]*?<\/script>/g," ").replace(/<style[\s\S]*?<\/style>/g," ").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
describe("daily SEO guides",()=>{
 it("100 pages, unique slugs/titles, deep enough, clean claims",()=>{
  expect(GUIDE_PAGES.length).toBeGreaterThanOrEqual(100);
  expect(new Set(GUIDE_PAGES.map(p=>p.slug)).size).toBe(GUIDE_PAGES.length);
  expect(new Set(GUIDE_PAGES.map(p=>p.title)).size).toBe(GUIDE_PAGES.length);
  for(const p of GUIDE_PAGES.slice(0,100)){
   const html=guidePage(p,"https://ceyo.si");
   expect(strip(html).split(" ").length).toBeGreaterThanOrEqual(550);
   expect(html).toContain("FAQPage"); expect(html).toContain("Free to start, no card");
   expect(html.toLowerCase()).not.toContain("token"); expect(html).not.toContain("3-day");
  }});
});
