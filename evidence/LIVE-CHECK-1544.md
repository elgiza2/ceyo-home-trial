# Live check — Dec 24, 2026 ~15:44 Cairo (browser.open fetch; follows redirects,
# final URL shown; hop count + headers NOT visible through this tool)
| URL | Final | Verdict |
|---|---|---|
| http://ceyo.si/ | http://ceyo.si/ (stayed http, full landing) | FAIL — no https redirect |
| http://web.ceyo.si/ | http://web.ceyo.si/ (stayed http) | FAIL — no https redirect |
| http://www.ceyo.si/pricing | https://ceyo.si/pricing | final correct; hop count unproven here (parent: curl -sI) |
| https://www.ceyo.si/pricing | https://ceyo.si/pricing | PASS final |
| https://ceyo.si/pricing | 200 content: $1/$2/$6 then $20/$60/$120, Egypt EGP 350/1050/2100 Vodafone Cash | PASS |
| https://ceyo.si/refund | 200 full Refund Policy, Megsy LLC, hello@ceyo.si | PASS |
| https://ceyo.si/robots.txt | Allow:/ + private Disallows + Sitemap line | PASS |
| https://web.ceyo.si/robots.txt | identical Allow:/ copy of apex | FAIL — must be Disallow: / |
| https://web.ceyo.si/sitemap.xml | 200 full apex sitemap | FAIL — must be 404 |
web noindex header: not observable via browser.open (no headers); robots/sitemap
copy proves the edge worker is NOT deployed yet. booking/frontdesk/shodi: not
rechecked here, untouched by this package (booking decision still pending).
