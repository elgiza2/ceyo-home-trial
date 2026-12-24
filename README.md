# Egypt price lock — Dec 24, 2026

Approved: ladder $1/$2/$6 months 1-3, then $20/$60/$120; Egypt EGP 350/1,050/2,100 from month four (yearly 3,500/10,500/21,000).

Live check 12:30 Cairo: ceyo.si/pricing shows $20/$60/$120, ladder, Egypt 350/1,050/2,100. No 100/250/600 in code or live pricing HTML (600 = Ultra browser minutes).

Root cause of flips: display country came from browser timezone (EG) while server quote country came from IP headers with US fallback; mismatch sent Egypt display through FX conversion, inventing EGP amounts instead of fixed catalogue. Multiple same-day publishes amplified flips.

Fix: useLocalPlanPrices Egypt lock — Egyptian regular/yearly/full amounts always from egyptPriceOf fixed catalogue; only ladder step uses server EGP equivalent. Server charge unchanged.

Tests: vitest useLocalPlanPrices + plans + localPrices = 33/33 passed, incl. regression: Cairo tz + wrong US quote 250 EGP -> Pro shows 1,050 / yearly 10,500.

Publish: extract over repo main, deploy once, verify /settings/plans signed-in Egypt + /pricing. No payment made.
