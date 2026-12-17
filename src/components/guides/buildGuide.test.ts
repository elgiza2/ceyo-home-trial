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
import { guideTheme, guideImageSvg, guideImagePath } from "./buildGuide";
describe("distinct full pages",()=>{
 it("8 designs in use, unique hero image per page, bot brand present",()=>{
  expect(new Set(GUIDE_PAGES.map(p=>guideTheme(p).name)).size).toBe(8);
  const svgs=GUIDE_PAGES.slice(0,100).map(p=>guideImageSvg(p,"https://ceyo.si"));
  expect(new Set(svgs).size).toBe(100);
  for(const p of GUIDE_PAGES.slice(0,100)){
   const html=guidePage(p,"https://ceyo.si");
   expect(html).toContain("/brand/ceyo-char.webp");
   expect(html).toContain(guideImagePath(p));
   expect(html).toContain('property="og:image" content="https://ceyo.si'+guideImagePath(p)+'"');
   expect(strip(html).split(" ").length).toBeGreaterThanOrEqual(900);
  }
 });
});
