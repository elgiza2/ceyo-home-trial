/** Browser-safe: which payment provider and local methods each country sees on the web. */
import type { BillingInterval, Tier } from "./plans";

export type WebProvider = "kashier" | "dodo";

/** Owner decision Dec 29, 2026: Kashier for the Arab world, Dodo Payments
 * for the rest of the world. Vodafone Cash is an Egyptian wallet
 * (01xxxxxxxxx) — Egypt only, never offered to other Arab countries.
 * Dodo yearly Pro/Ultra products are still missing below, so those two
 * checkouts fail closed with an honest unavailable message until the
 * products exist in the Dodo account; monthly plans and Plus yearly run. */
export const DODO_ENABLED = true;

/** Arab League countries billed through Kashier. */
export const ARAB_COUNTRIES = new Set([
  "EG", "SA", "AE", "KW", "QA", "BH", "OM", "JO", "LB", "SY", "IQ", "YE",
  "PS", "SD", "LY", "TN", "DZ", "MA", "MR", "SO", "DJ", "KM",
]);
export const isArabCountry = (country: string): boolean => ARAB_COUNTRIES.has(country.toUpperCase());

/** Arab world -> Kashier; rest of world -> Dodo Payments. */
export const providerFor = (country: string): WebProvider =>
  isArabCountry(country) ? "kashier" : "dodo";

const LOCAL: Record<string, string[]> = {
  IN: ["UPI", "RuPay"], BR: ["Pix"], NL: ["iDEAL"], BE: ["Bancontact"], AT: ["EPS"], PT: ["Multibanco"],
  PL: ["BLIK"], KR: ["Kakao Pay", "Naver Pay", "PAYCO"], PH: ["GCash"], HK: ["Alipay HK"], CN: ["WeChat Pay"],
  US: ["Cash App Pay", "Klarna", "Afterpay"], GB: ["Klarna", "Afterpay", "Revolut Pay"],
};
const EURO = ["DE", "FR", "IT", "ES", "IE", "FI", "LU", "GR", "SK", "SI", "EE", "LV", "LT", "MT", "CY"];

/** Methods shown to the user for their country (Dodo also filters live on its own page). */
export function methodsFor(country: string): string[] {
  const c = country.toUpperCase();
  if (c === "EG") return ["Vodafone Cash", "Card"];
  // Other Arab countries: Kashier card (charged in EGP, disclosed).
  // Never promise Vodafone Cash or local wallets Kashier has not enabled.
  if (isArabCountry(c)) return ["Card"];
  const local = LOCAL[c] ?? (EURO.includes(c) ? ["Klarna", "Satispay"] : []);
  const wallets = c === "IN" ? ["Apple Pay"] : ["Apple Pay", "Google Pay"];
  return [...local, ...wallets, "Card"];
}

/** Dodo product ids created in the live Dodo account for each sold plan. */
export const DODO_PRODUCTS: Partial<Record<`${Tier}_${BillingInterval}`, string>> = {
  plus_monthly: "pdt_0NrRdUFg3DCVXcFIwxtZ8",
  plus_yearly: "pdt_0NrRdUKXUpNmAzmIh6e94",
  pro_monthly: "pdt_0NrRdUOtBHojMrEPiQs3D",
  ultra_monthly: "pdt_0NrRdUSlRFO4r1gHi28Fn",
};

/** NOTE: there is deliberately no timezone/language -> country helper.
 * Pricing country comes only from the server IP-country header
 * (src/routes/api/billing.ts countryOf); a browser timezone must never
 * change currency, amount, or payment methods. */

/** Egypt price lock: Africa/Cairo timezone maps to EG; other zones return null. */
export function countryFromTimeZone(timeZone: string): string | null {
  return timeZone === "Africa/Cairo" ? "EG" : null;
}




