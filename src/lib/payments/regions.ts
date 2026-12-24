/** Browser-safe: which payment provider and local methods each country sees on the web. */
import type { BillingInterval, Tier } from "./plans";

export type WebProvider = "kashier" | "dodo";

/** Dodo Payments is paused: every web country pays through Kashier until the owner re-enables it.
 * While paused there is NO international/USD web checkout: non-Egypt buyers get
 * Kashier card only, charged in EGP at the converted USD price, and the UI must
 * say so. Vodafone Cash is an Egyptian wallet (01xxxxxxxxx) — Egypt only, never
 * offered to other countries. Re-enabling Dodo also needs pro_yearly/ultra_yearly
 * products (missing below), a gift path, and the $1 first-month offer
 * (currently Kashier/Play only); do not flip this flag alone. */
export const DODO_ENABLED = false;

/** Egypt pays through Kashier (card + Vodafone Cash in EGP); everyone else through Dodo Payments when enabled. */
export const providerFor = (country: string): WebProvider => (!DODO_ENABLED || country.toUpperCase() === "EG" ? "kashier" : "dodo");

const LOCAL: Record<string, string[]> = {
  IN: ["UPI", "RuPay"], BR: ["Pix"], NL: ["iDEAL"], BE: ["Bancontact"], AT: ["EPS"], PT: ["Multibanco"],
  PL: ["BLIK"], KR: ["Kakao Pay", "Naver Pay", "PAYCO"], PH: ["GCash"], HK: ["Alipay HK"], CN: ["WeChat Pay"],
  US: ["Cash App Pay", "Klarna", "Afterpay"], GB: ["Klarna", "Afterpay", "Revolut Pay"],
};
const EURO = ["DE", "FR", "IT", "ES", "IE", "FI", "LU", "GR", "SK", "SI", "EE", "LV", "LT", "MT", "CY"];

/** Methods shown to the user for their country (Dodo also filters live on its own page). */
export function methodsFor(country: string): string[] {
  const c = country.toUpperCase();
  if (c === "EG") return ["Card", "Vodafone Cash"];
  // Dodo paused: Kashier card is the only real web method outside Egypt.
  // Never promise Vodafone Cash or Dodo local wallets (UPI/Pix/…) here.
  if (!DODO_ENABLED) return ["Card"];
  const local = LOCAL[c] ?? (EURO.includes(c) ? ["Klarna", "Satispay"] : []);
  const wallets = c === "IN" ? ["Apple Pay"] : ["Apple Pay", "Google Pay"];
  return ["Card", ...wallets, ...local];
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




