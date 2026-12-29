/** Guest entry gate: Welcome comes before signup, exactly once per browser.
 *
 * Landing (ceyo.si) and the app (web.ceyo.si) are different origins, so the
 * landing cannot read the app's "seen welcome" flag. Start CTAs therefore go
 * to /welcome on the app host, which decides here: first-visit guests see the
 * tour and Get Started continues to signup; returning guests who finished
 * Welcome go straight to signup; signed-in users go home untouched.
 */

import { attributionQueryString } from "./analytics/attribution";

export const WELCOME_SEEN_KEY = "ceyo.welcome.v1";
export const WELCOME_SEEN_LEGACY_KEY = "megsy_seen_welcome_v2";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

const defaultStorage = (): StorageLike | null => {
  try { return typeof localStorage !== "undefined" ? localStorage : null; } catch { return null; }
};

export function hasSeenWelcome(storage: StorageLike | null = defaultStorage()): boolean {
  try {
    return !!(storage?.getItem(WELCOME_SEEN_KEY) || storage?.getItem(WELCOME_SEEN_LEGACY_KEY));
  } catch { return false; }
}

export function markWelcomeSeen(storage: StorageLike | null = defaultStorage()): void {
  try {
    storage?.setItem(WELCOME_SEEN_KEY, "1");
    storage?.setItem(WELCOME_SEEN_LEGACY_KEY, "1");
  } catch { /* private mode: tour may repeat, entry still works */ }
}

const PLANS = new Set(["plus", "pro", "ultra"]);
const INTERVALS = new Set(["monthly", "yearly"]);
/** Landing emits interval=annual; billing canonical is "yearly". Normalize
 * instead of dropping, or annual intent vanishes at the auth hop. */
export const normalizeInterval = (v: string | null) => {
  const t = (v ?? "").trim().toLowerCase();
  if (t === "annual" || t === "year" || t === "yearly") return "yearly";
  if (t === "month" || t === "monthly") return "monthly";
  return INTERVALS.has(t) ? t : null;
};

/** Canonical region param is "eg" | "global". Older links emitted
 *  region=egypt / region=EG and were silently dropped at the welcome hop,
 *  flipping Egypt visitors to Global pricing. Normalize, never drop. */
export const normalizeRegion = (v: string | null): "eg" | "global" | null => {
  const t = (v ?? "").trim().toLowerCase();
  if (t === "eg" || t === "egypt" || t === "egy") return "eg";
  if (t === "global" || t === "world" || t === "intl" || t === "international") return "global";
  return null;
};

/** Plans page for a chosen paid tier — the plan must survive signup. */
export function plansPathFromSearch(search: string | URLSearchParams): string | null {
  const q = typeof search === "string" ? new URLSearchParams(search) : search;
  const plan = q.get("plan");
  if (!plan || !PLANS.has(plan)) return null;
  const out = new URLSearchParams({ tier: plan });
  const interval = normalizeInterval(q.get("interval"));
  if (interval) out.set("interval", interval);
  // Separate full checkout page (owner Dec 30): old /welcome?plan= links
  // land on /checkout, not back on the pricing sheet.
  return `/checkout?${out.toString()}`;
}

/** Only allowlisted signup params survive the Welcome hop
 * (plan/interval/ref + sanitized campaign attribution). Dropping
 * utm params / fbclid here killed ad attribution for first-time visitors:
 * params rode landing -> /welcome, then vanished before /auth capture. */
export function signupPathFromSearch(search: string | URLSearchParams): string {
  const q = typeof search === "string" ? new URLSearchParams(search) : search;
  const out = new URLSearchParams({ mode: "signup" });
  const plan = q.get("plan");
  if (plan && PLANS.has(plan)) out.set("plan", plan);
  const interval = normalizeInterval(q.get("interval"));
  if (interval) out.set("interval", interval);
  const region = normalizeRegion(q.get("region"));
  if (region) out.set("region", region);
  const ref = q.get("ref");
  if (ref && /^[a-z0-9_-]{1,32}$/i.test(ref)) out.set("ref", ref);
  // Land on the chosen plan after auth instead of dropping it at signup.
  const plans = plansPathFromSearch(q);
  if (plans) out.set("redirect", plans);
  const attribution = attributionQueryString(q);
  if (attribution) for (const [k, v] of new URLSearchParams(attribution)) out.set(k, v);
  return `/auth?${out.toString()}`;
}

/** Where /welcome sends someone who should not see the tour, or null to show it. */
export function welcomeRedirect(opts: {
  signedIn: boolean;
  seen: boolean;
  search: string | URLSearchParams;
}): string | null {
  if (opts.signedIn) {
    const base = plansPathFromSearch(opts.search) ?? "/";
    const attribution = attributionQueryString(opts.search);
    if (!attribution) return base;
    return `${base}${base.includes("?") ? "&" : "?"}${attribution}`;
  }
  if (opts.seen) return signupPathFromSearch(opts.search);
  return null;
}
