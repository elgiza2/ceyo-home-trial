# Ceyo preview-real + prices/UTM — 26 Dec 2026
Overlay over current main (PR #23 clean-real). 7 files under files/:
- src/pages/preview-shell/PreviewShellPage.tsx + test + literalAuditDec26.test.tsx (restored)
- src/components/landing/serveLanding.server.ts
- src/lib/welcomeGate.ts, src/pages/welcome/FirstOpenGate.tsx
- src/lib/payments/pricesOneSource.test.ts (new guard)
Design: uploaded full-preview_0_myfx.html itself (md5 ab195a83ec11785886c963c90d8c6bc2,
identical to src/pages/welcome/ceyo-full-preview.html, untouched byte-for-byte),
wired real via the ui-fix2 bridge: real Supabase/agentApi data, no demo flash
(dataApplied unhide), back works, chat answers + persists, settings full pages,
switches 49.5x30, message 14px/76%, bot names max 3 words, live bots only.
Signup AuthPage untouched (md5 d5af8f0455ca2b46f95199e94039fc87).
Prices one source: plans.ts only (Plus $1/$2/$6->$20/$199, Pro $5/$10/$18->$60/$599,
Ultra $10/$20/$36->$120/$999, Egypt 350/1050/2100, annual 3500/10500/21000).
Guard test fails on any flipped set ($1.99/$6.99, $4.5..., $22/$72/$144) in pricing html.
UTM/fbclid: landing per-visitor html now private,no-store (public cache dropped
attribution); signed-in welcome hop captures + preserves attribution to home/plans;
signup hop already preserved. Email-shaped params never carried.
Verified locally: vitest 53/53 (shell 33, attribution 9, serveLanding 7, guard 4),
tsc clean, bun run build succeeded.
NOT live-verified: publish + phone check (parent browser).
Publish: branch from main, overlay files/, build, PR diff = exactly these 7 files,
merge, deploy, verify live phone: app.ceyo.si preview design + real bots no flash,
chat send/reply/persist, settings full pages, switches, small message;
ceyo.si/pricing prices correct twice 10 min apart; ceyo.si/?utm_source=facebook&fbclid=test
Start -> web.ceyo.si URL still carries utm_source+fbclid (guest and signed-in).
