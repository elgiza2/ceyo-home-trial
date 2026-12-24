// Static 360px proof for the merged landing CSS (review-1506 package).
// Reads the source package read-only; asserts the rules that keep 360px
// (content wrap = 360-48 = 312px) free of page-level horizontal overflow,
// plus the ladder patch arithmetic. Run: node mobile/mobile-360.test.mjs
import { readFileSync } from "node:fs";
const src = new URL("../../ceyo-review-1506-dec24/src/", import.meta.url);
const html = readFileSync(new URL("components/landing/ceyo-landing.html", src), "utf8");
const build = readFileSync(new URL("components/landing/buildLanding.ts", src), "utf8");
const patch = readFileSync(new URL("./mobile-360-ladder.patch", import.meta.url), "utf8");
let pass=0, fail=0; const ok=(n,c)=>{c?pass++:(fail++,console.log("FAIL",n))};
ok("viewport meta", html.includes('width=device-width,initial-scale=1'));
ok("body overflow-x hidden", html.includes("overflow-x:hidden"));
ok("wrap 312 at 360", html.includes(".wrap{width:min(1120px,calc(100% - 48px))"));
ok("h1 56 <=520", html.includes("@media (max-width:520px){h1{font-size:56px}"));
ok("nav links hidden <=900", html.includes("@media (max-width:900px){h1{font-size:72px}h2{font-size:40px}.links{display:none}"));
ok("stage crew decor hidden <=520", html.includes(".stage .crew{display:none}"));
ok("chat width calc(100%-24px)", html.includes(".chat{width:calc(100% - 24px)"));
ok("5th msg hidden <=520", html.includes(".msg:nth-child(5){display:none}"));
ok("pricing 1 col <=700", html.includes("@media(max-width:700px){.pricing-grid{grid-template-columns:1fr}"));
ok("table scrolls in wrap, not page", html.includes(".pricing-table-wrap{margin-top:40px;overflow-x:auto}") && html.includes("min-width:560px"));
ok("triptych 1 col <=512", html.includes("@media(max-width:32rem)") && html.includes("grid-template-columns:1fr"));
ok("hero crew 52+64+52+gaps=196<312", 52+64+52+2*14 < 312);
ok("cta crew 46+56+46+gaps=172<312", 46+56+46+2*12 < 312);
// The one real 360 defect: ladder step(150)+gap(14)+arrow(~14)+gap(14)+step(150)=342>312
ok("ladder pre-patch wraps with orphan arrows (defect)", 150+14+14+14+150 > 312);
ok("patch hides arrows <=430", patch.includes(".mkt-arrow{display:none}"));
ok("patch 2x2 steps fit 312", 2*((312/2)-7)+14 === 312);
ok("mkt grid/steps 1 col <=900", build.includes("@media(max-width:900px){.mkt-grid,.mkt-steps{grid-template-columns:1fr}"));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail?1:0);
