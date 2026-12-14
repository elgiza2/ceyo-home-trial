import { Capacitor, registerPlugin } from "@capacitor/core";

type PendingPurchase = { purchaseToken: string; productId: string };
const billing = registerPlugin<{
  purchase(options: { productId: string; accountId: string; offerId: string }): Promise<{ purchaseToken: string }>;
  restore(): Promise<{ purchases: PendingPurchase[] }>;
  purchaseGift(options: { productId: string; accountId: string }): Promise<{ purchaseToken: string }>;
}>("CeyoPlayBilling");

/** True inside the Ceyo Android app (Capacitor build or WebView shell).
 *  In-app purchases there must go through Google Play Billing only —
 *  never Kashier/Dodo/external checkout. */
export function isPlayApp(): boolean {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") return true;
  if (typeof window === "undefined") return false;
  return Boolean((window as unknown as { MegsyAndroid?: unknown }).MegsyAndroid)
    || /CeyoAndroid\//.test(window.navigator?.userAgent || "");
}

export async function purchasePlay(productId: string, accountId: string, offerId = "first-two-months"): Promise<string> {
  const result = await billing.purchase({ productId, accountId, offerId });
  return result.purchaseToken;
}

/** One-time gift card purchase through Google Play's own sheet. */
export async function purchasePlayGift(productId: string, accountId: string): Promise<string> {
  const result = await billing.purchaseGift({ productId, accountId });
  return result.purchaseToken;
}

/** App builds from before gift cards have no Google Play gift checkout. */
export function playGiftUnsupported(error: unknown): boolean {
  const e = error as { code?: unknown; message?: unknown } | null;
  return /unimplemented|not implemented/i.test(`${String(e?.code ?? "")} ${String(e?.message ?? error)}`);
}

/** Ceyo subscriptions Google Play still marks unconfirmed on this phone. Older app builds lack this and return none. */
export async function pendingPlayPurchases(): Promise<PendingPurchase[]> {
  try {
    const result = await billing.restore();
    return (result.purchases ?? []).filter((p) => typeof p.purchaseToken === "string" && p.purchaseToken.length >= 10);
  } catch {
    return [];
  }
}
