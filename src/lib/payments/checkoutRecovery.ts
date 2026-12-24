/**
 * Client-side checkout resilience helpers (audit Dec 24, 2026).
 * A payment attempt that reached "waiting for confirmation" is kept in
 * sessionStorage so a refresh mid-payment resumes polling the SAME
 * order instead of inviting a second payment. Records are bound to the
 * account, plan and gift flag, and expire after 30 minutes (the sheet
 * itself stops polling at 15). The idempotency key identifies one
 * checkout attempt across retries: the server derives the order id
 * from it, so a network drop during checkout creation followed by a
 * retry reuses the same pending order instead of creating a duplicate.
 */
import type { BillingInterval, Tier } from "./plans";

export const PENDING_CHECKOUT_KEY = "ceyo:pending-checkout";
export const PENDING_CHECKOUT_TTL_MS = 30 * 60 * 1000;

export type PendingCheckout = {
  orderId: string;
  tier: Tier;
  interval: BillingInterval;
  gift: boolean;
  check: "db" | "wallet" | "dodo";
  userId: string;
  createdAt: number;
};

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const defaultStorage = (): StorageLike | null => {
  try { return typeof window !== "undefined" ? window.sessionStorage : null; }
  catch { return null; }
};

export function savePendingCheckout(record: PendingCheckout, storage: StorageLike | null = defaultStorage()): void {
  try { storage?.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(record)); } catch { /* private mode */ }
}

export function clearPendingCheckout(storage: StorageLike | null = defaultStorage()): void {
  try { storage?.removeItem(PENDING_CHECKOUT_KEY); } catch { /* ignore */ }
}

/** The saved attempt, only when it belongs to this account/plan and is fresh. */
export function loadPendingCheckout(
  match: { tier: Tier; interval: BillingInterval; gift: boolean; userId: string | null | undefined },
  storage: StorageLike | null = defaultStorage(),
  now: number = Date.now(),
): PendingCheckout | null {
  let raw: string | null = null;
  try { raw = storage?.getItem(PENDING_CHECKOUT_KEY) ?? null; } catch { return null; }
  if (!raw) return null;
  let parsed: Partial<PendingCheckout>;
  try { parsed = JSON.parse(raw) as Partial<PendingCheckout>; }
  catch { clearPendingCheckout(storage); return null; }
  const valid = typeof parsed.orderId === "string" && parsed.orderId.length >= 5
    && parsed.tier === match.tier && parsed.interval === match.interval
    && parsed.gift === match.gift
    && typeof parsed.userId === "string" && !!match.userId && parsed.userId === match.userId
    && (parsed.check === "db" || parsed.check === "wallet" || parsed.check === "dodo")
    && typeof parsed.createdAt === "number" && now - parsed.createdAt < PENDING_CHECKOUT_TTL_MS
    && parsed.createdAt <= now;
  if (!valid) {
    // Stale, foreign-account or different-plan records must never resume.
    if (typeof parsed.createdAt === "number" && now - parsed.createdAt >= PENDING_CHECKOUT_TTL_MS) {
      clearPendingCheckout(storage);
    }
    return null;
  }
  return parsed as PendingCheckout;
}

/** One key per checkout attempt; reused across retries of that attempt. */
export function newIdempotencyKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
