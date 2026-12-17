/** Server-only cross entitlement (Ceyo ⇄ Shodi). Contract: docs/cross-shodi-auth.md */
import { SignJWT, importPKCS8 } from "jose";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { SubscriptionRow } from "@/lib/ceyo/usage";
import { googlePlayConfiguration } from "@/lib/payments/playCredentials.server";
import { PaymentsUnavailable } from "@/lib/payments/kashier.server";
import {
  crossEntitlement,
  shodiGrantDecision,
  shodiPlayEntitlement,
  SHODI_PACKAGE,
  type CrossEntitlement,
} from "./entitlement";

const db = () => supabaseAdmin as never as { from: (t: string) => any };

const SUB_COLS = "plan,tier,product_id,provider,interval,status,amount,amount_cents,current_period_end,expires_at,end_date,next_billing_date,created_at";

export async function readCrossEntitlement(userId: string): Promise<CrossEntitlement> {
  const [subs, profile] = await Promise.all([
    db().from("subscriptions").select(SUB_COLS).eq("user_id", userId).order("created_at", { ascending: false }).limit(10),
    db().from("profiles").select("plan,trial_ends_at").eq("id", userId).maybeSingle(),
  ]);
  // Fail closed on a broken read: never report a paid unlock we cannot prove.
  if (subs.error && profile.error) throw new Error("Entitlement unavailable");
  return crossEntitlement(
    (subs.data ?? []) as SubscriptionRow[],
    profile.data?.plan ?? null,
    Date.now(),
    profile.data?.trial_ends_at ?? null,
  );
}

async function playAccessToken(): Promise<string> {
  // Same operator credential as Ceyo Play billing (Vault/pool, server-only);
  // the package differs, so the token is minted here instead of reusing the
  // Ceyo-package helper. Throws PaymentsUnavailable when unconfigured.
  const { raw } = await googlePlayConfiguration();
  const sa = JSON.parse(raw) as { client_email: string; private_key: string };
  const key = await importPKCS8(sa.private_key, "RS256");
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/androidpublisher" })
    .setProtectedHeader({ alg: "RS256" }).setIssuer(sa.client_email)
    .setAudience("https://oauth2.googleapis.com/token").setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  const json = (await res.json().catch(() => ({}))) as { access_token?: string };
  if (!json.access_token) throw new PaymentsUnavailable("Google Play sign-in failed");
  return json.access_token;
}

/**
 * Vice versa: a verified Shodi Plus purchase grants Ceyo Plus free until the
 * Play period ends. Idempotent (re-linking the same purchase refreshes the
 * same single subscriptions row) and never clobbers a better live Ceyo plan.
 */
export async function linkShodiPurchase(userId: string, purchaseToken: string, claimedProductId = "") {
  const token = await playAccessToken();
  const res = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${SHODI_PACKAGE}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`,
    { headers: { authorization: `Bearer ${token}` } },
  );
  if (!res.ok) return { ok: false as const, reason: "purchase_not_verified" };
  const entitled = shodiPlayEntitlement(await res.json(), claimedProductId);
  if (!entitled.ok) return { ok: false as const, reason: entitled.reason };

  if (entitled.acknowledgementPending) {
    // Acknowledge within Play's 3-day window or it refunds/revokes.
    await fetch(
      `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${SHODI_PACKAGE}/purchases/subscriptions/${encodeURIComponent(entitled.productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
      { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: "{}" },
    ).catch(() => undefined);
  }

  const { data: existing } = await db().from("subscriptions").select(SUB_COLS).eq("user_id", userId).maybeSingle();
  const decision = shodiGrantDecision(existing as SubscriptionRow | null, entitled.expiryMs);
  if (decision.write) {
    const { error } = await db().from("subscriptions").upsert({
      user_id: userId,
      plan: "plus",
      interval: entitled.interval,
      provider: "shodi_play",
      status: "active",
      current_period_end: new Date(entitled.expiryMs).toISOString(),
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    if (error) throw new Error("Could not activate the included Ceyo Plus");
    // Keep profiles.plan in step for surfaces that read it directly; only
    // raise a free profile, never lower a paid one.
    await db().from("profiles").update({ plan: "plus" }).eq("id", userId).eq("plan", "free");
  }
  return {
    ok: true as const,
    granted: decision.write,
    reason: decision.reason,
    productId: entitled.productId,
    expiresAt: new Date(entitled.expiryMs).toISOString(),
    entitlement: await readCrossEntitlement(userId),
  };
}
