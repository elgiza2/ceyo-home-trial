# Ceyo canonical reference

This is the single reference for hosting, publishing, pricing, and refunds. Other documents must link here instead of restating conflicting values.

## Hosting and publishing

- Cloudflare Worker `ceyo-proxy` serves `ceyo.si`, `www.ceyo.si`, `web.ceyo.si`, `app.ceyo.si`, and `telegram.ceyo.si`, forwarding to `ceyo-sigma.vercel.app`. The Worker copy in this repo may lag the deployed Worker; verify live before changing it.
- Production Vercel project: `ceyo` in scope `mrelgizas-5673` (production alias `ceyo-sigma.vercel.app`, cut over Dec 30, 2026 after the old `hello-95395439` account hit the Hobby daily deployment limit). The duplicate `cosmic-momentum-compass` Vercel project (team `elgizanewio-8265`) is not the production publisher: paused Dec 29, 2026 with preview deployments disabled and an always-ignore build step; its `*.vercel.app` alias returns 503. Do not unpause it. Cloudflare DNS for ceyo/www/web/app/telegram all point at the single production Vercel target behind Worker `ceyo-proxy`.
- Lovable is not the production publisher. Do not publish production from Lovable or a duplicate project.
- Supabase project: `kcrssdgsefhpzoidlhhm`.
- Batch changes into one PR/publish where possible; Vercel Hobby deployment limits apply.
- Run `npm run guard`, tests, and `npm run build` before publishing.

## Pricing source

The executable pricing catalogue is `src/lib/payments/plans.ts`. Public copy, legal text, landing pages, and AI-facing files must derive from or match that catalogue.

Approved Plus / Pro / Ultra prices:

- USD monthly: 20 / 60 / 120.
- USD yearly: 199 / 599 / 999.
- EGP monthly: 350 / 1,050 / 2,100.
- EGP yearly: 3,500 / 10,500 / 21,000.
- Intro months 1–3: Plus USD 1/2/6, Pro USD 5/10/18, Ultra USD 10/20/36; regular price starts month 4.

## Payments and refunds

- Kashier for the Arab world (Vodafone Cash in Egypt only); Dodo Payments for the rest of the world (owner, Dec 29, 2026).
- Refunds are manual and case-by-case through `hello@ceyo.si`; do not promise an automatic refund or a fixed refund window unless the owner changes this policy.
- Do not publish internal token allowances.

## Repository hygiene

- Do not commit patch/zip archives, generated reports, evidence dumps, `__pycache__`, or one-off overlay packages.
- Do not delete code unless references were checked across static imports, dynamic imports, string routes, webhooks, cron, edge functions, Telegram, and mobile.
- Never commit secret values. Report a suspected secret by file and type only.
