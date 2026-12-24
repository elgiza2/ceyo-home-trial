/** @doc dodo-webhook — receives Dodo Payments webhooks (Standard Webhooks signature),
 *  marks dodo_orders paid, grants credits and upgrades the user's plan.
 *
 *  Status rules (money-critical):
 *  - Only a known success event may set `paid`, and only a known failure event may
 *    set `failed`.
 *  - An event we do not classify must NEVER rewrite the status of an order that has
 *    already settled. Dodo sends plenty of them (`subscription.updated`,
 *    `credit.added`, `payment.processing`…), and treating them as "pending" used to
 *    silently undo a completed payment.
 *  - Payment/subscription ids are written only when the event actually carries them,
 *    so a later unrelated event cannot wipe the id of a real payment.
 *
 *  Part B audit fixes (Dec 24, 2026):
 *  - Grants are decided from the server-priced dodo_orders row (user, plan,
 *    credits, amount, currency), never from webhook metadata alone; an
 *    unknown order grants nothing.
 *  - Idempotency is claim-first: the payment_events row is inserted before
 *    any grant, so concurrent duplicates cannot both grant (needs the
 *    unique index in docs/sql/20261224-billing-webhook-hardening.sql; the
 *    pre-check below still covers sequential replays without it). A
 *    processing failure deletes the claim and returns 500 so Dodo retries.
 *  - Credits move only on payment.succeeded, once per payment id
 *    (payment.succeeded + subscription.active for one purchase used to
 *    double-grant).
 *  - Refund/chargeback downgrades and is terminal; a failed renewal is
 *    past_due (grace to period end), and a cancellation with a future
 *    period end keeps the paid plan until that date.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  classifyDodoEvent,
  decideDodoGrant,
  dodoCancellationAction,
  dodoCreditGrantKey,
  fallbackPeriodEndIso,
} from "../_shared/billingWebhookLogic.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, webhook-id, webhook-signature, webhook-timestamp",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function b64ToBytes(b64: string) {
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/** Standard Webhooks: sign "<id>.<timestamp>.<body>" with the base64 secret. */
async function verify(secretRaw: string, id: string, ts: string, body: string, header: string) {
  const secret = secretRaw.startsWith("whsec_") ? secretRaw.slice(6) : secretRaw;
  let keyBytes: Uint8Array;
  try {
    keyBytes = b64ToBytes(secret);
  } catch {
    keyBytes = new TextEncoder().encode(secret);
  }
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${ts}.${body}`));
  const expected = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return header
    .split(" ")
    .map((p) => (p.includes(",") ? p.split(",")[1] : p))
    .some((p) => {
      if (!p || p.length !== expected.length) return false;
      let diff = 0;
      for (let i = 0; i < p.length; i++) diff |= p.charCodeAt(i) ^ expected.charCodeAt(i);
      return diff === 0;
    });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const raw = await req.text();
  const secret = Deno.env.get("DODO_WEBHOOK_SECRET");
  const id = req.headers.get("webhook-id") ?? "";
  const ts = req.headers.get("webhook-timestamp") ?? "";
  const sigHeader = req.headers.get("webhook-signature") ?? "";

  if (!secret) return json({ error: "DODO_WEBHOOK_SECRET is not configured" }, 503);
  if (!id || !ts || !sigHeader) return json({ error: "missing signature headers" }, 401);
  // Standard Webhooks replay window: a captured signed event must not
  // grant credits/plan again days later under a fresh webhook-id check
  // race. Dodo retries within minutes, so 5 minutes is generous.
  const tsSeconds = Number(ts);
  if (!Number.isFinite(tsSeconds) || Math.abs(Date.now() / 1000 - tsSeconds) > 300) {
    return json({ error: "stale webhook timestamp" }, 401);
  }
  if (!(await verify(secret, id, ts, raw, sigHeader))) {
    return json({ error: "invalid signature" }, 401);
  }

  let event: any;
  try {
    event = JSON.parse(raw);
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  const type = String(event?.type ?? "");
  const data = event?.data ?? {};
  const meta = data?.metadata ?? {};
  const orderId = String(meta.order_id ?? "");
  const metaUserId = String(meta.user_id ?? "");
  const kind = classifyDodoEvent(type);

  // Claim-first idempotency: insert the event row before granting. A
  // unique-violation (or an already-seen row) means this delivery is a
  // duplicate and must grant nothing.
  const claim = await admin.from("payment_events").insert({
    user_id: metaUserId || null,
    event_type: type,
    polar_event_id: `dodo_${id}`,
    payload: event,
  });
  if (claim.error) {
    if ((claim.error as { code?: string }).code === "23505")
      return json({ ok: true, duplicate: true });
    const { data: seen } = await admin
      .from("payment_events")
      .select("id")
      .eq("polar_event_id", `dodo_${id}`)
      .maybeSingle();
    if (seen) return json({ ok: true, duplicate: true });
    console.error("dodo webhook: claim insert failed", claim.error.message);
    return json({ error: "event claim failed" }, 500);
  }

  try {
    // The server-priced order row is the only grant authority.
    const { data: order } = orderId
      ? await admin
          .from("dodo_orders")
          .select("order_id,user_id,amount,currency,credits,plan,status,raw,created_at")
          .eq("order_id", orderId)
          .maybeSingle()
      : { data: null };
    const userId = String(order?.user_id ?? "");

    if (orderId && order) {
      const patch: Record<string, unknown> = { raw: event };
      if (kind === "success_initial" || kind === "success_renewal") patch.status = "paid";
      else if (kind === "refund") patch.status = "refunded";
      else if (kind === "payment_failed") patch.status = "failed";
      // neutral/unknown/subscription_dead leave the settled status alone.
      if (data?.payment_id) patch.dodo_payment_id = data.payment_id;
      if (data?.subscription_id) patch.dodo_subscription_id = data.subscription_id;
      let q = admin.from("dodo_orders").update(patch).eq("order_id", orderId);
      // Terminal/settled states are never rewritten by failure or replay:
      // paid survives a late failure, refunded survives a replayed success.
      if (patch.status === "failed") q = q.eq("status", "pending");
      else if (patch.status === "paid") q = q.neq("status", "refunded");
      await q;
    } else if (orderId) {
      console.error("dodo webhook: unknown order, no grant", orderId, type);
    }

    if (kind === "success_initial" || kind === "success_renewal") {
      const amountCents =
        data?.total_amount === undefined || data?.total_amount === null
          ? null
          : Number(data.total_amount);
      const decision = decideDodoGrant({
        kind,
        order: order ?? null,
        metadataUserId: metaUserId,
        eventAmountCents: amountCents,
        eventCurrency: data?.currency ? String(data.currency) : null,
      });
      if (!decision.grant) {
        // Money may have moved but does not match the server order: grant
        // nothing, keep the event claimed, alert via logs for review.
        console.error("dodo webhook: grant refused", decision.reason, orderId, type);
      } else {
        const creditKey = dodoCreditGrantKey(type, String(data?.payment_id ?? ""), orderId);
        if (decision.credits > 0 && creditKey) {
          const { data: already } = await admin
            .from("credit_transactions")
            .select("id")
            .eq("description", creditKey)
            .limit(1)
            .maybeSingle();
          if (!already) {
            await admin.rpc("add_credits", {
              p_user_id: decision.userId,
              p_amount: decision.credits,
              p_description: creditKey,
            });
          }
        }
        if (decision.plan) {
          const trialDays = Math.min(31, Math.max(0, Number((order?.raw as any)?.trial_days ?? 0) || 0));
          await admin
            .from("profiles")
            .update({
              plan: decision.plan,
              ...(trialDays > 0
                ? { trial_ends_at: new Date(Date.now() + trialDays * 86_400_000).toISOString() }
                : { trial_ends_at: null }),
            })
            .eq("id", decision.userId);
          const { data: existing } = await admin
            .from("subscriptions")
            .select("id,current_period_end")
            .eq("user_id", decision.userId)
            .maybeSingle();
          // Never write a null period end over a live one (a null end +
          // active status reads as a forever grant in entitlement code),
          // and never create a forever row: fall back to a bounded end.
          const periodEnd =
            data?.next_billing_date ??
            (existing?.current_period_end && Date.parse(existing.current_period_end) > Date.now()
              ? existing.current_period_end
              : fallbackPeriodEndIso(String((order?.raw as any)?.plan_key ?? ""), Date.now()));
          const row = {
            plan: decision.plan,
            status: "active",
            currency: String(order?.currency ?? "USD").toUpperCase(),
            amount_cents:
              amountCents !== null && Number.isFinite(amountCents)
                ? Math.round(amountCents)
                : Math.round(Number(order?.amount ?? 0) * 100),
            current_period_end: periodEnd,
            auto_renew: true,
          };
          if (existing?.id) {
            await admin.from("subscriptions").update(row).eq("id", existing.id);
          } else {
            await admin.from("subscriptions").insert({ user_id: decision.userId, ...row });
          }
        }
      }
    }

    if (kind === "refund" && userId) {
      // Refund/chargeback ends the entitlement now (the money went back),
      // unless another active subscription still covers the account.
      // A newer paid order (re-subscribed after this one) keeps its plan.
      const { data: newer } = await admin
        .from("dodo_orders")
        .select("order_id")
        .eq("user_id", userId)
        .eq("status", "paid")
        .neq("order_id", orderId)
        .gt("created_at", String(order?.created_at ?? "1970-01-01"))
        .limit(1);
      if (!newer?.length) {
        await admin
          .from("subscriptions")
          .update({ status: "cancelled", auto_renew: false })
          .eq("user_id", userId);
        await admin.from("profiles").update({ plan: "free", trial_ends_at: null }).eq("id", userId);
      }
    }

    if (kind === "payment_failed" && userId) {
      // Failed renewal: past_due grace until the paid period ends — the
      // plan is not cut the moment a card declines.
      await admin
        .from("subscriptions")
        .update({ status: "past_due" })
        .eq("user_id", userId)
        .eq("status", "active");
    }

    if (kind === "subscription_dead" && userId) {
      if (dodoCancellationAction(data?.next_billing_date ?? null, Date.now()) === "keep_until_period_end") {
        await admin
          .from("subscriptions")
          .update({ auto_renew: false, current_period_end: data.next_billing_date })
          .eq("user_id", userId);
      } else {
        await admin.from("profiles").update({ plan: "free" }).eq("id", userId);
        await admin
          .from("subscriptions")
          .update({ status: "cancelled", auto_renew: false })
          .eq("user_id", userId);
      }
    }
  } catch (err) {
    // Release the claim so Dodo's retry can actually process the event.
    await admin.from("payment_events").delete().eq("polar_event_id", `dodo_${id}`);
    console.error("dodo webhook: processing failed", err);
    return json({ error: "processing failed" }, 500);
  }

  return json({ ok: true });
});
