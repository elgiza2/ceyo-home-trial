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
