# Ceyo Telegram version (@Ceyoai)

Telegram-only surface: bot + Mini App on **telegram.ceyo.si**. Stars payments
and Telegram auto-registration exist **only here** — the main site/app
checkout and sign-up are untouched.

## What works in code
- Webhook: `POST https://telegram.ceyo.si/api/telegram/webhook`
  (legacy alias `/api/public/channels/telegram`), secret-token verified.
- Chat with the user's Ceyo agent (memory tools), saved to the account.
- Commands: `/start /help /bots /new /subscribe /app /unlink`, inline buttons,
  bot switching, voice notes (transcribed via Gemini pool key).
- **Auto-registration**: first `/start` or `/subscribe`, or opening the Mini
  App (initData HMAC verified in `/api/public/channels/telegram-auth`,
  host-gated to telegram.ceyo.si), creates auth user
  `tg<id>@telegram.ceyo.si` + profile + primary bot + channel identity.
  Existing app users can still link with the in-app code/deep link.
- **Telegram Stars (XTR)**: `/subscribe` → plan buttons → `sendInvoice`
  (Plus 1000⭐, Pro 3000⭐, Ultra 6000⭐ monthly, 30-day recurring) →
  `pre_checkout_query` validated → `successful_payment` activates
  `subscriptions` (provider `telegram_stars`) + `payment_orders` row,
  idempotent on the Telegram charge id.

## Token
Read server-side only, in order: `TELEGRAM_BOT_TOKEN` env →
`provider_api_keys` row `provider='telegram'` (active) → Supabase Vault
`CEYO_TELEGRAM_CHANNEL_TOKEN`. Never commit or log it.

## Go-live checklist
1. DNS: `telegram.ceyo.si` → same hosting as `app.ceyo.si`
   (checked Dec 12: name resolves but HTTPS does not serve yet).
2. Put the BotFather token in one of the stores above (server env or pool).
3. Run `TELEGRAM_BOT_TOKEN=… node scripts/telegram-setup.mjs`
   (webhook + secret, commands, menu button → telegram.ceyo.si, name/desc).
   Commands were already set Dec 12; webhook intentionally not set until live.
4. BotFather: set Mini App / menu button URL to `https://telegram.ceyo.si`.
5. Test: `/start` (auto-account), chat, voice note, `/subscribe` with a
   small Stars purchase, confirm plan active in app.

## Mini App payments (Dec 17, 2026)
- Screen: `https://telegram.ceyo.si/telegram-pay` (host-gated; main hosts show
  "open inside Telegram" only). API: `POST /api/telegram/payments`.
- Stars: `createInvoiceLink` XTR + `openInvoice`, monthly
  `subscription_period=2592000`, pre-checkout validated, activation once on
  `successful_payment` charge id. Cancel renewal + refund buttons on screen;
  `refunded_payment` webhook revokes. `/paysupport` added.
- TON (Hamza decision, inside Mini App): TON Connect manifest
  `/tonconnect-manifest.json`, wallet link stored, quote = plan USD / live
  TON-USD market rate (CoinGecko → Binance fallback, 60s cache, 10-min lock,
  unique comment), server verifies destination+amount+comment+time on
  Toncenter v3 before activating; quote/tx unique = no double activation.
- **Feature flag / removal:** TON needs BOTH
  `CEYO_TELEGRAM_TON_ENABLED=true` + `CEYO_TELEGRAM_TON_ADDRESS=<merchant wallet>`
  (server) and `VITE_CEYO_TELEGRAM_TON_ENABLED=true` (build). Remove/set false
  either flag → TON button + API gone, Stars/main app untouched.
  Optional `TONCENTER_API_KEY` raises chain-read limits.
- Migration: `20261217093000_telegram_ton_payments.sql` (quotes + wallet links,
  RLS on, service-role only).
- Compliance warning: Telegram rules require Stars for digital services inside
  Telegram; TON inside the Mini App risks bot restriction/removal on mobile.
  Flag exists so it can be killed instantly.
- Stars math (estimate): 1000/3000/6000⭐ at ~$0.013/Star net ≈ $13/$39/$78
  before Fragment withdrawal costs — below $20/$60/$120. No price change made.
