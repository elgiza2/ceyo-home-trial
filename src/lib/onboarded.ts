import { writeCache } from "@/lib/offlineCache";

const completedAccounts = new Set<string>();

export function isOnboarded(uid: string) {
  return completedAccounts.has(uid);
}

/** Seed completion before navigating home so the gate never re-checks. */
export function markOnboarded(uid: string) {
  completedAccounts.add(uid);
  writeCache("onboarded", true, uid);
}

/** Drop a stale completion mark (e.g. onboarding_completed was set before
 *  the username write landed) so the gate routes back to setup. */
export function forgetOnboarded(uid: string) {
  completedAccounts.delete(uid);
  writeCache("onboarded", false, uid);
}
