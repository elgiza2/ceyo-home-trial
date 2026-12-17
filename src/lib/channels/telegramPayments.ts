/** Telegram Mini App payments only. Never import into ceyo.si/app checkout. */
import { PLAN_PRICES, type BillingInterval, type Tier } from "@/lib/payments/plans";
import { STARS_PRICES } from "./telegramStars";

export const TELEGRAM_HOST = "telegram.ceyo.si";
export const TON_FLAG = "CEYO_TELEGRAM_TON_ENABLED";
export const TON_CLIENT_FLAG = "VITE_CEYO_TELEGRAM_TON_ENABLED";
export const TON_QUOTE_TTL_SECONDS = 600;

export const isTelegramPaymentHost = (host: string) =>
  [TELEGRAM_HOST, "localhost", "127.0.0.1"].includes(host.toLowerCase().replace(/:\d+$/, ""));

export const flagOn = (v: unknown) => v === true || v === "true" || v === "1";

/** Client flag is display-only; server re-checks CEYO_TELEGRAM_TON_ENABLED. */
export const tonClientEnabled = () =>
  flagOn((import.meta as unknown as { env?: Record<string, string> }).env?.[TON_CLIENT_FLAG]);

export type TelegramPlan = { tier: Tier; usd: number; stars: number };
export const telegramPlans = (interval: BillingInterval = "monthly"): TelegramPlan[] =>
  (Object.keys(PLAN_PRICES) as Tier[]).map((tier) => ({
    tier, usd: PLAN_PRICES[tier][interval]!, stars: STARS_PRICES[tier][interval]!,
  }));

/**
 * Stars economics (estimate, not a Telegram guarantee): retail is roughly
 * 50 Stars/$1; developer withdrawal value varies by Fragment/TON rate and
 * hold/fees. At an illustrative $0.013/Star net, 1000/3000/6000 Stars net
 * about $13/$39/$78 before withdrawal costs — below $20/$60/$120 list.
 * Keep prices unchanged until Hamza approves a change; show him this math.
 */
export const starsNetEstimateUsd = (stars: number, usdPerStar = 0.013) =>
  Math.round(stars * usdPerStar * 100) / 100;

export function tonAmountNano(usd: number, tonUsdRate: number): bigint {
  if (!Number.isFinite(usd) || usd <= 0 || !Number.isFinite(tonUsdRate) || tonUsdRate < 0.01 || tonUsdRate > 100)
    throw new Error("invalid_ton_quote");
  // Ceil so the locked quote never under-collects by rounding.
  return BigInt(Math.ceil((usd / tonUsdRate) * 1e9));
}
export const nanoToTon = (nano: string | bigint) => Number(BigInt(nano)) / 1e9;
export const tonComment = (quoteId: string) => `ceyo:${quoteId}`;

export type TonTx = {
  hash?: string; now?: number; utime?: number; description?: { aborted?: boolean };
  in_msg?: {
    source?: string | null; destination?: string | null; value?: string | null; bounced?: boolean | null;
    message_content?: { decoded?: { comment?: string; text?: string } | null } | null;
    msg_data?: { text?: string } | null;
  } | null;
};
const rawAddr = (a?: string | null) => (a ?? "").trim().toLowerCase();
/** Address equality tolerant of raw vs friendly forms is done server-side with
 *  @ton/ton Address parsing; here compare already-normalized raw forms. */
export function matchTonPayment(tx: TonTx, q: {
  destinationRaw: string; amountNano: string; comment: string; createdAt: number; expiresAt: number;
}): boolean {
  const m = tx.in_msg;
  if (!m || m.bounced || tx.description?.aborted) return false;
  if (rawAddr(m.destination) !== rawAddr(q.destinationRaw)) return false;
  try { if (BigInt(m.value ?? "0") < BigInt(q.amountNano)) return false; } catch { return false; }
  const comment = m.message_content?.decoded?.comment ?? m.message_content?.decoded?.text ?? m.msg_data?.text ?? "";
  if (comment.trim() !== q.comment) return false;
  const at = tx.now ?? tx.utime ?? 0;
  // Small clock/indexer grace; quote comment is unique so old payments cannot match.
  return at >= q.createdAt - 120 && at <= q.expiresAt + 1800;
}
