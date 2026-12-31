/** Telegram Stars (XTR) pricing — Telegram surface ONLY (bot + telegram.ceyo.si Mini App).
 *  Never import this into the main site/app checkout. */
import { PLAN_PRICES, type BillingInterval, type Tier } from "@/lib/payments/plans";

/** Gross-up: user buys Stars at ~$0.02/Star, Telegram payout is $0.013/Star,
 *  so price = ceil(plan USD / 0.013) and the net matches the plan price.
 *  Plus $20→1539⭐ (net $20.01), Pro $60→4616⭐ ($60.01), Ultra $120→9231⭐ ($120.00). */
export const STARS_PAYOUT_USD = 0.013;
export const starsForUsd = (usd: number) => Math.ceil(usd / STARS_PAYOUT_USD);
export const STARS_PRICES: Record<Tier, Partial<Record<BillingInterval, number>>> = {
  plus: { monthly: starsForUsd(PLAN_PRICES.plus.monthly!), yearly: starsForUsd(PLAN_PRICES.plus.yearly!) },
  pro: { monthly: starsForUsd(PLAN_PRICES.pro.monthly!), yearly: starsForUsd(PLAN_PRICES.pro.yearly!) },
  ultra: { monthly: starsForUsd(PLAN_PRICES.ultra.monthly!), yearly: starsForUsd(PLAN_PRICES.ultra.yearly!) },
};
export const WEB_PAY_URL = "https://web.ceyo.si/pricing";
export const WEB_PAY_NOTE = "💳 Visa / Mastercard / other methods: pay on the web.";

export const starsOf = (tier: string, interval: string): number | null => {
  const v = STARS_PRICES[tier as Tier]?.[interval as BillingInterval];
  return typeof v === "number" ? v : null;
};

export const TIER_LABEL: Record<Tier, string> = { plus: "Plus", pro: "Pro", ultra: "Ultra" };

const TIER_RANK: Record<string, number> = { plus: 1, pro: 2, ultra: 3 };

export type StarsExistingSub = {
  plan?: string | null; interval?: string | null; provider?: string | null;
  current_period_end?: string | null;
} | null | undefined;

/**
 * Activation terms for a paid Stars invoice against the current row.
 * Never downgrade: a lower Stars purchase on a higher active plan extends
 * time on the higher plan (same rule as gift redemption) and keeps its
 * interval/provider, instead of overwriting plan/interval/provider and
 * shortening current_period_end. An upgrade/same-tier purchase never
 * shortens the period either.
 */
export function resolveStarsActivation(
  existing: StarsExistingSub, tier: Tier, interval: BillingInterval,
  periodEnd: Date, now = new Date(),
): { plan: string; interval: string; provider: string; current_period_end: string; extendedHigherPlan: boolean } {
  const existingEnd = existing?.current_period_end ? new Date(existing.current_period_end) : null;
  const active = Boolean(existingEnd && existingEnd.getTime() > now.getTime());
  const existingRank = active ? (TIER_RANK[String(existing?.plan || "").toLowerCase()] ?? 0) : 0;
  const purchasedMs = Math.max(0, periodEnd.getTime() - now.getTime());
  if (existing && active && existingRank > TIER_RANK[tier]) {
    return {
      plan: String(existing.plan).toLowerCase(),
      interval: existing.interval || interval,
      provider: existing.provider || "telegram_stars",
      current_period_end: new Date(existingEnd!.getTime() + purchasedMs).toISOString(),
      extendedHigherPlan: true,
    };
  }
  const end = active && existingEnd!.getTime() > periodEnd.getTime() ? existingEnd! : periodEnd;
  return {
    plan: tier, interval, provider: "telegram_stars",
    current_period_end: end.toISOString(), extendedHigherPlan: false,
  };
}

/** Invoice payload binds the payment to one user/plan; verified again on
 *  pre_checkout_query and successful_payment, never trusted from the client. */
export function starsPayload(userId: string, tier: Tier, interval: BillingInterval) {
  return `ceyo:${tier}:${interval}:${userId}`;
}

/** Invoice-link payload (createInvoiceLink): XTR, recurring for monthly, no chat_id. */
export const XMAS_USD: Record<Tier, number> = { plus: 1, pro: 5, ultra: 10 };
export const xmasStarsOf = (tier: Tier, interval: BillingInterval) => interval === "yearly" ? Math.ceil((starsOf(tier, "yearly") ?? 0) / 2) : starsForUsd(XMAS_USD[tier]);
export function starsInvoiceLink(userId: string, tier: Tier, interval: BillingInterval, offer?: string) {
  const inv = starsInvoice(0, userId, tier, interval, offer);
  if (!inv) return null;
  const { chat_id: _chatId, ...link } = inv;
  return link;
}
export function parseStarsPayload(payload: string) {
  const m = payload.match(/^ceyo:(plus|pro|ultra):(monthly|yearly):([0-9a-f-]{36})$/i);
  return m ? { tier: m[1].toLowerCase() as Tier, interval: m[2].toLowerCase() as BillingInterval, userId: m[3] } : null;
}

/** sendInvoice body for a Stars subscription (30-day recurring for monthly). */
export function starsInvoice(chatId: number, userId: string, tier: Tier, interval: BillingInterval, offer?: string) {
  const amount = offer === "xmas" ? xmasStarsOf(tier, interval) : starsOf(tier, interval);
  if (!amount) return null;
  return {
    chat_id: chatId,
    title: `Ceyo ${TIER_LABEL[tier]}`,
    description: interval === "monthly"
      ? `اشتراك Ceyo ${TIER_LABEL[tier]} الشهري ($${PLAN_PRICES[tier].monthly}/شهر) — يتجدد كل 30 يوم بـ Stars، وتقدر تلغي من إعدادات تيليجرام.`
      : `اشتراك Ceyo ${TIER_LABEL[tier]} السنوي ($${PLAN_PRICES[tier].yearly}/سنة) بـ Telegram Stars.`,
    payload: starsPayload(userId, tier, interval),
    currency: "XTR",
    prices: [{ label: `Ceyo ${TIER_LABEL[tier]} ${interval}`, amount }],
    ...(interval === "monthly" && offer !== "xmas" ? { subscription_period: 2592000 } : {}),
  };
}

export function plansText() {
  return [
    "⭐ اشترك بـ Telegram Stars — من تيليجرام بس:",
    "",
    `Plus — ${STARS_PRICES.plus.monthly} ⭐/شهر`,
    `Pro — ${STARS_PRICES.pro.monthly} ⭐/شهر`,
    `Ultra — ${STARS_PRICES.ultra.monthly} ⭐/شهر`,
    "",
    "اختار خطتك 👇 التجديد كل 30 يوم وتقدر تلغي من إعدادات تيليجرام.",
    "",
    WEB_PAY_NOTE,
  ].join("\n");
}

export const plansKeyboard = () => ({
  inline_keyboard: [
    ...(Object.keys(STARS_PRICES) as Tier[]).map((tier) => [
      { text: `⭐ ${TIER_LABEL[tier]} — ${STARS_PRICES[tier].monthly} Stars/شهر`, callback_data: `pay:${tier}:monthly` },
    ]),
    [{ text: "💳 Pay on web (Visa/Mastercard)", url: WEB_PAY_URL }],
  ],
});
