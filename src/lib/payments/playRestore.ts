/** Browser-only: hand unconfirmed Google Play subscriptions on this phone to the server, which verifies and confirms them. */
import { supabase } from "@/integrations/supabase/legacyClient";
import { isPlayApp, pendingPlayPurchases } from "@/lib/native/playBilling";

/** Returns how many earlier purchases the server confirmed and activated.
 *  Pass a productId to recover only that product (checkout must not treat a
 *  recovered purchase of a different plan as this plan's success). */
export async function recoverPlayPurchases(productId?: string): Promise<number> {
  if (!isPlayApp()) return 0;
  const all = await pendingPlayPurchases();
  const pending = productId ? all.filter((p) => p.productId === productId) : all;
  if (!pending.length) return 0;
  const { data } = await supabase.auth.getSession();
  const access = data.session?.access_token;
  if (!access) return 0;
  let confirmed = 0;
  for (const p of pending) {
    const res = await fetch("/api/billing", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${access}` },
      body: JSON.stringify({ action: "play_restore", purchaseToken: p.purchaseToken }),
    }).catch(() => null);
    if (res?.ok) confirmed++;
  }
  return confirmed;
}
