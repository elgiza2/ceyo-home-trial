# Telegram isolation regression plan (run before/after publish)
1. ceyo.si/ landing, /pricing ($20/$60/$120, Free to start, no card), guides load; no Stars/TON UI.
2. web.ceyo.si login + chat + Kashier checkout opens (decline test only); no telegram-pay UI.
3. app.ceyo.si loads; Play billing unchanged.
4. telegram.ceyo.si opens full-screen Mini App, auto-login, same account/bots/plan; chat reply works.
5. @Ceyoai /start, /app button, /subscribe, /paysupport; Stars invoice link opens; small real Stars purchase only with Hamza approval; plan activates once; cancel renewal; refund test only if Hamza approves.
6. TON flag OFF: no TON button, API ton_quote=403. Flag ON+address: connect wallet, quote ≈ USD/rate, pay small/test first, verify activation once, replay verify = already paid.
7. Headers: telegram host must be frameable by Telegram (frame-ancestors) and CSP must allow TON Connect bridge; check live headers — vercel.json was NOT changed in this package.
8. Rollback: flags off (TON), revert zip commit (all), migration tables can stay unused.
