/** Server-only Telegram Mini App payments (telegram.ceyo.si).
 *  Stars = subscription inside Telegram. TON = Hamza-approved, feature-flagged
 *  (CEYO_TELEGRAM_TON_ENABLED=true + CEYO_TELEGRAM_TON_ADDRESS); set flag
 *  false/absent to remove TON instantly without touching Stars or main app. */
import { priceOf, type BillingInterval, type Tier } from "@/lib/payments/plans";
import { starsInvoiceLink } from "./telegramStars";
import { flagOn, isTelegramPaymentHost, matchTonPayment, tonAmountNano, tonComment, TON_FLAG, TON_QUOTE_TTL_SECONDS, type TonTx } from "./telegramPayments";

type Db = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];
// New telegram_* tables are not in generated types yet.
const t = (db: Db, name: string) => (db as unknown as { from: (n: string) => any }).from(name);
const err = (code: string, status = 400) => Response.json({ error: code }, { status, headers: { "Cache-Control": "no-store" } });
const ok = (body: unknown) => Response.json(body, { headers: { "Cache-Control": "no-store" } });

export const tonServerEnabled = () => flagOn(process.env[TON_FLAG]) && Boolean(process.env.CEYO_TELEGRAM_TON_ADDRESS?.trim());

async function ctx(request: Request, body: any) {
  // Mini App launches on app.ceyo.si (telegram.ceyo.si redirects to t.me),
  // so hostname proves nothing: require Telegram-signed initData whose user
  // matches the signed-in account's linked Telegram identity.
  const { authenticateRequest } = await import("@/lib/api/authenticateRequest");
  const auth = await authenticateRequest(request).catch(() => null);
  if (!auth) return { res: err("sign_in_required", 401) };
  const initData = typeof body?.initData === "string" ? body.initData : "";
  if (!initData && !isTelegramPaymentHost(new URL(request.url).hostname)) return { res: err("telegram_only", 403) };
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  if (initData) {
    const { telegramBotToken } = await import("./credentials.server");
    const { verifyInitData } = await import("./telegramAccount.server");
    const token = await telegramBotToken().catch(() => null);
    const tgUser = token ? await verifyInitData(initData, token).catch(() => null) : null;
    if (!tgUser) return { res: err("invalid_init_data", 403) };
    const linked = await identity(db, auth.user.id);
    if (linked && linked !== tgUser.id) return { res: err("telegram_mismatch", 403) };
  }
  return { db, userId: auth.user.id };
}
const plan = (b: any): { tier: Tier; interval: BillingInterval } | null =>
  ["plus", "pro", "ultra"].includes(b?.tier) && ["monthly", "yearly"].includes(b?.interval)
    ? { tier: b.tier, interval: b.interval } : null;

async function identity(db: Db, userId: string) {
  const { data } = await db.from("channel_identities").select("external_user_id")
    .eq("platform", "telegram").eq("user_id", userId).maybeSingle();
  return data?.external_user_id ? Number(data.external_user_id) : null;
}
async function botCall(method: string, body: unknown) {
  const { telegramBotToken } = await import("./credentials.server");
  const token = await telegramBotToken().catch(() => null);
  if (!token) throw new Error("channel_unavailable");
  const { telegramRequest } = await import("@/lib/keys/telegram.server");
  return telegramRequest(token, method, body);
}

let rateCache: { at: number; rate: number; source: string } | null = null;
export async function tonUsdRate(fetcher: typeof fetch = fetch) {
  if (rateCache && Date.now() - rateCache.at < 60_000) return rateCache;
  const tries: [string, string, (j: any) => number][] = [
    ["coingecko", "https://api.coingecko.com/api/v3/simple/price?ids=the-open-network&vs_currencies=usd", (j) => j?.["the-open-network"]?.usd],
    ["binance", "https://api.binance.com/api/v3/ticker/price?symbol=TONUSDT", (j) => Number(j?.price)],
  ];
  for (const [source, url, pick] of tries) {
    try {
      const r = await fetcher(url, { signal: AbortSignal.timeout(6000), headers: { accept: "application/json" } });
      if (!r.ok) continue;
      const rate = pick(await r.json());
      if (Number.isFinite(rate) && rate >= 0.01 && rate <= 100) {
        rateCache = { at: Date.now(), rate, source }; return rateCache;
      }
    } catch { /* next source */ }
  }
  throw new Error("rate_unavailable");
}

async function activate(db: Db, userId: string, tier: Tier, interval: BillingInterval, orderId: string) {
  const end = new Date(Date.now() + (interval === "yearly" ? 365 : 30) * 86400_000);
  const sub = await db.from("subscriptions").upsert({
    user_id: userId, plan: tier, interval, provider: "telegram_ton",
    current_period_end: end.toISOString(), last_order_id: orderId, updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (sub.error) throw new Error("activation_failed");
  return end.toISOString();
}

export async function handleTelegramPayments(request: Request) {
  const body = await request.json().catch(() => ({}));
  const c = await ctx(request, body);
  if ("res" in c) return c.res;
  const { db, userId } = c;
  try {
    switch (body?.action) {
      case "status": {
        const [{ data: sub }, { data: order }, { data: wallet }] = await Promise.all([
          db.from("subscriptions").select("plan,interval,provider,current_period_end").eq("user_id", userId).maybeSingle(),
          db.from("payment_orders").select("id,tier,interval,amount,currency,status,provider_ref,created_at")
            .eq("user_id", userId).eq("provider", "telegram_stars").eq("status", "paid")
            .order("created_at", { ascending: false }).limit(1).maybeSingle(),
          t(db, "telegram_wallet_links").select("address").eq("user_id", userId).maybeSingle(),
        ]);
        return ok({ subscription: sub ?? null, latestStarsOrder: order ?? null, wallet: wallet?.address ?? null, tonEnabled: tonServerEnabled() });
      }
      case "stars_invoice": {
        const p = plan(body); if (!p) return err("bad_plan");
        if (!(await identity(db, userId))) return err("telegram_link_required", 403);
        const inv = starsInvoiceLink(userId, p.tier, p.interval, body.offer === "xmas" ? "xmas" : undefined);
        if (!inv) return err("bad_plan");
        const r = await botCall("createInvoiceLink", inv);
        if (typeof r.result !== "string") return err("invoice_unavailable", 503);
        return ok({ invoiceUrl: r.result });
      }
      case "stars_cancel": case "stars_refund": {
        const tgId = await identity(db, userId); if (!tgId) return err("telegram_link_required", 403);
        const { data: order } = await db.from("payment_orders").select("id,provider_ref,status")
          .eq("user_id", userId).eq("provider", "telegram_stars").eq("status", "paid")
          .order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (!order?.provider_ref) return err("no_stars_payment", 404);
        if (body.action === "stars_cancel") {
          await botCall("editUserStarSubscription", { user_id: tgId, telegram_payment_charge_id: order.provider_ref, is_canceled: true });
          return ok({ canceled: true, note: "Access stays until the paid period ends." });
        }
        await botCall("refundStarPayment", { user_id: tgId, telegram_payment_charge_id: order.provider_ref });
        await db.from("payment_orders").update({ status: "refunded" }).eq("id", order.id).eq("user_id", userId);
        // Refunded access ends now; refunded_payment webhook does the same idempotently.
        await db.from("subscriptions").update({ current_period_end: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq("user_id", userId).eq("last_order_id", order.id);
        return ok({ refunded: true });
      }
      case "wallet_link": {
        const address = typeof body.address === "string" ? body.address.trim() : "";
        const { Address } = await import("@ton/ton");
        try { Address.parse(address); } catch { return err("bad_wallet_address"); }
        const r = await t(db, "telegram_wallet_links").upsert(
          { user_id: userId, address, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
        if (r.error) return err("wallet_link_unavailable", 503);
        return ok({ wallet: address });
      }
      case "ton_quote": {
        if (!tonServerEnabled()) return err("ton_disabled", 403);
        const p = plan(body); if (!p) return err("bad_plan");
        const usd = priceOf(p.tier, p.interval); if (!usd) return err("bad_plan");
        const { rate, source } = await tonUsdRate();
        const amountNano = tonAmountNano(usd, rate).toString();
        const id = crypto.randomUUID().replace(/-/g, "").slice(0, 24);
        const destination = process.env.CEYO_TELEGRAM_TON_ADDRESS!.trim();
        const expiresAt = new Date(Date.now() + TON_QUOTE_TTL_SECONDS * 1000);
        const row = { id, user_id: userId, tier: p.tier, interval: p.interval, usd_amount: usd,
          ton_usd_rate: rate, amount_nano: amountNano, destination, comment: tonComment(id),
          status: "pending", expires_at: expiresAt.toISOString() };
        const r = await t(db, "telegram_ton_quotes").insert(row);
        if (r.error) return err("quote_unavailable", 503);
        return ok({ quoteId: id, tier: p.tier, interval: p.interval, usd, tonUsdRate: rate, rateSource: source,
          amountNano, amountTon: Number(amountNano) / 1e9, destination, comment: row.comment,
          expiresAt: row.expires_at, validUntil: Math.floor(expiresAt.getTime() / 1000) });
      }
      case "ton_verify": {
        if (!tonServerEnabled()) return err("ton_disabled", 403);
        const quoteId = typeof body.quoteId === "string" ? body.quoteId : "";
        const { data: q } = await t(db, "telegram_ton_quotes").select("*").eq("id", quoteId).eq("user_id", userId).maybeSingle();
        if (!q) return err("quote_not_found", 404);
        if (q.status === "paid") return ok({ paid: true, already: true, quoteId });
        const { Address } = await import("@ton/ton");
        const destinationRaw = Address.parse(q.destination).toRawString();
        const url = `https://toncenter.com/api/v3/transactions?account=${encodeURIComponent(q.destination)}&limit=50&sort=desc`;
        const headers: Record<string, string> = { accept: "application/json" };
        if (process.env.TONCENTER_API_KEY) headers["X-API-Key"] = process.env.TONCENTER_API_KEY;
        const r = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
        if (!r.ok) return err("chain_unavailable", 503);
        const txs: TonTx[] = (await r.json())?.transactions ?? [];
        const tx = txs.find((x) => matchTonPayment(x, {
          destinationRaw, amountNano: String(q.amount_nano), comment: q.comment,
          createdAt: Math.floor(new Date(q.created_at).getTime() / 1000),
          expiresAt: Math.floor(new Date(q.expires_at).getTime() / 1000),
        }));
        if (!tx?.hash) return ok({ paid: false, pending: true });
        // Claim quote+tx atomically (unique tx_hash); loser sees already-paid.
        const claim = await t(db, "telegram_ton_quotes")
          .update({ status: "paid", tx_hash: tx.hash, sender_address: tx.in_msg?.source ?? null, paid_at: new Date().toISOString() })
          .eq("id", q.id).eq("status", "pending").select("id").maybeSingle();
        if (claim.error || !claim.data) return ok({ paid: true, already: true, quoteId });
        const orderId = `ceyo_ton_${q.id}`;
        const order = await db.from("payment_orders").upsert({
          id: orderId, user_id: userId, tier: q.tier, interval: q.interval,
          amount: Number(q.amount_nano) / 1e9, currency: "TON", usd_amount: q.usd_amount,
          discount_percent: 0, provider: "telegram_ton", method: "ton",
          purpose: "subscription", status: "paid", provider_ref: tx.hash,
        }, { onConflict: "id", ignoreDuplicates: true });
        if (order.error) return err("activation_unavailable", 503);
        const periodEnd = await activate(db, userId, q.tier, q.interval, orderId);
        return ok({ paid: true, quoteId, txHash: tx.hash, currentPeriodEnd: periodEnd });
      }
      default: return err("bad_action");
    }
  } catch (e) {
    return err(e instanceof Error ? e.message : "payment_unavailable", 503);
  }
}
