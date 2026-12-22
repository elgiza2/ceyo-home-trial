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
   expect(html.toLowerCase()).not.toMatch(/own cloud computer|cloud computer per bot|separate computer/);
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
   // OG/LD image is the raster social image, never the .svg poster.
   expect(html).toContain('property="og:image" content="https://ceyo.si/og-image.jpg"');
   expect(html).not.toContain('property="og:image" content="https://ceyo.si'+guideImagePath(p)+'"');
   expect(html).toContain('property="og:image:alt"');
   expect(strip(html).split(" ").length).toBeGreaterThanOrEqual(900);
  }
 });
});
import { guideResponse, guideImageResponse } from "./buildGuide";
describe("guide svg route",()=>{
 it("serves image via page route slug.svg and image route, 404 unknown",async()=>{
  const p=GUIDE_PAGES[0];
  const req=new Request("https://ceyo.si/guides/"+p.slug+".svg");
  const viaPage=guideResponse(req,p.slug+".svg");
  expect(viaPage.status).toBe(200);
  expect(viaPage.headers.get("content-type")).toContain("image/svg+xml");
  expect(await viaPage.text()).toContain("<svg");
  const viaImage=guideImageResponse(req,p.slug);
  expect(viaImage.status).toBe(200);
  expect(guideResponse(req,"no-such-guide.svg").status).toBe(404);
  expect(guideResponse(req,p.slug).headers.get("content-type")).toContain("text/html");
 });
});
import { guideDesign } from "./buildGuide";
describe("distinct clean design + motion per guide",()=>{
 it("every page unique fingerprint, 12 layouts, motion + reduced-motion",()=>{
  const ds=GUIDE_PAGES.slice(0,100).map(guideDesign);
  expect(new Set(ds.map(d=>d.fingerprint)).size).toBe(100);
  expect(new Set(ds.map(d=>d.layout)).size).toBe(12);
  expect(new Set(ds.map(d=>d.pattern)).size).toBe(6);
  for(let i=1;i<ds.length;i++) expect(ds[i].layout).not.toBe(ds[i-1].layout);
  for(const p of GUIDE_PAGES.slice(0,100)){
   const html=guidePage(p,"https://ceyo.si");
   expect(html).toContain(`data-design="${guideDesign(p).fingerprint}"`);
   expect(html).toContain("prefers-reduced-motion");
   expect(html).toContain("cubic-bezier(.23,1,.32,1)");
   expect(html).toContain("animation-timeline:view()");
  }
 });
});
import { guidesIndex } from "./buildGuide";
describe("seo quality gate dec17",()=>{
 it("complete descs, acronym casing, index schema + internal links",()=>{
  for(const p of GUIDE_PAGES){ expect(p.desc.length).toBeLessThanOrEqual(155); expect(p.desc.endsWith(".")).toBe(true);
   expect(p.title).not.toMatch(/\b(Seo|Ux|Hr|Pr)\b/); }
  const idx=guidesIndex("https://ceyo.si");
  expect(idx).toContain("ItemList"); expect(idx).toContain("BreadcrumbList");
  expect(idx).toContain('href="/compare"'); expect(idx).toContain("What these guides cover");
 });
});
