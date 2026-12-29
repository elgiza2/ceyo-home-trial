/** Minimal pending-checkout storage used by CheckoutSheet (same key/shape as checkoutRecovery). */
export type PendingCheckout = {
  tier: string;
  interval: string;
  email?: string;
  gift?: boolean;
  orderId?: string;
  check?: "" | "db" | "wallet" | "dodo";
  savedAt: number;
  [key: string]: unknown;
};

const KEY = "ceyo:pending-checkout";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function savePendingCheckout(input: Omit<PendingCheckout, "savedAt"> & { savedAt?: number }): void {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...input, savedAt: input.savedAt ?? Date.now() }));
  } catch { /* storage unavailable */ }
}

export function readPendingCheckout<T extends PendingCheckout = PendingCheckout>(match?: Partial<T>): T | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    if (!parsed || typeof parsed.savedAt !== "number" || Date.now() - parsed.savedAt > MAX_AGE_MS) return null;
    if (match) {
      for (const [k, v] of Object.entries(match)) {
        if (v !== undefined && (parsed as Record<string, unknown>)[k] !== v) return null;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearPendingCheckout(): void {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
