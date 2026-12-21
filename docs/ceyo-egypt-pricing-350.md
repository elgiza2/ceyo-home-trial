# Ceyo Egypt pricing — 350 EGP (ceyo-egypt-pricing-350)

Fixed Egyptian-pound pricing for Egypt, paid in EGP via Kashier. This is not an FX conversion of the USD list.

| Plan | Monthly | Yearly (10 monthly payments) |
| --- | ---: | ---: |
| Plus | 350 EGP | 3,500 EGP |
| Pro | 1,050 EGP | 10,500 EGP |
| Ultra | 2,100 EGP | 21,000 EGP |

Source of truth: `EGYPT_PLAN_PRICES_EGP` / `egyptPriceOf` in `src/lib/payments/plans.ts`.

Applied in:
- Egypt page `https://ceyo.si/countries/egypt` (cards, FAQ, structured data in EGP)
- `https://ceyo.si/pricing` (Egypt pricing section linking to the Egypt page)
- Billing quote (`src/routes/api/billing.ts`) for Kashier/Egypt
- Kashier checkout and saved-card renewals (`src/lib/payments/kashier.server.ts`)

Global USD pricing is unchanged: Plus $20, Pro $60, Ultra $120 per month.
