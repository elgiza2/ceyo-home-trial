import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { getAuthState, subscribeAuthState } from "@/lib/authStore";
import { isOnboarded, markOnboarded } from "@/lib/onboarded";
import { cachedOwner, readCache } from "@/lib/offlineCache";

/**
 * Flow (Hamza, Dec 26 2026): first-open slides BEFORE signup
 * (/welcome, guests only) -> real signup -> post-signup slides
 * (/onboarding, incl. "What should we call you?") for NEW accounts only.
 * Old accounts never see the second slide again: completed setup, an
 * established account (already has bots), or an account older than the
 * new-account window all go straight home.
 */
export const NEW_ACCOUNT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function needsPostSignupOnboarding(input: {
  onboardingCompleted: boolean | null | undefined;
  accountCreatedAt: string | null | undefined;
  botCount: number | null | undefined;
  now?: number;
}): boolean {
  if (input.onboardingCompleted) return false;
  if ((input.botCount ?? 0) > 0) return false; // established/old account
  const created = input.accountCreatedAt ? Date.parse(input.accountCreatedAt) : NaN;
  // No provable creation date = not provably new: never trap an old
  // account in slide 2 because its profile row is missing.
  if (!Number.isFinite(created)) return false;
  return (input.now ?? Date.now()) - created <= NEW_ACCOUNT_WINDOW_MS;
}

type Decision = "pending" | "home" | "onboarding";
/** Decision survives route remounts: settings/subpage navigation must not
 *  re-run the profile+bots queries behind another loading screen. */
const decisionCache = new Map<string, Decision>();

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const [decision, setDecision] = useState<Decision>(() => {
    const uid = getAuthState().userId || cachedOwner();
    if (uid && decisionCache.has(uid)) return decisionCache.get(uid)!;
    return uid && (isOnboarded(uid) || readCache<boolean>("onboarded", uid)) ? "home" : "pending";
  });

  useEffect(() => {
    let alive = true;
    const check = async (uid: string | null) => {
      if (!uid) { if (alive) setDecision("home"); return; } // ProtectedRoute handles guests
      if (isOnboarded(uid) || readCache<boolean>("onboarded", uid)) { if (alive) setDecision("home"); return; }
      try {
        const [{ data: profile }, { count }] = await Promise.all([
          supabase.from("profiles").select("onboarding_completed,created_at").eq("id", uid).maybeSingle(),
          supabase.from("bots").select("id", { count: "exact", head: true }).eq("owner_id", uid),
        ]);
        if (!alive) return;
        const needed = needsPostSignupOnboarding({
          onboardingCompleted: (profile as { onboarding_completed?: boolean } | null)?.onboarding_completed,
          accountCreatedAt: (profile as { created_at?: string } | null)?.created_at,
          botCount: count,
        });
        if (!needed) markOnboarded(uid); // old/completed: never re-check or show slide 2
        decisionCache.set(uid, needed ? "onboarding" : "home");
        setDecision(needed ? "onboarding" : "home");
      } catch {
        if (alive) setDecision("home"); // never trap anyone on a failed read
      }
    };
    const auth = getAuthState();
    if (auth.resolved) void check(auth.userId);
    const unsub = subscribeAuthState((s) => { if (s.resolved) void check(s.userId); });
    return () => { alive = false; unsub(); };
  }, [pathname]);

  if (decision === "onboarding" && pathname !== "/onboarding")
    return <Navigate to="/onboarding" replace />;
  // Direct /onboarding: old/completed accounts never see slide 2.
  if (decision === "home" && pathname === "/onboarding")
    return <Navigate to="/" replace />;
  if (decision === "pending")
    return <div role="status" aria-label="Loading" style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#fcfcfc", color: "#111", fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 700 }}>Ceyo</div>;
  return <>{children}</>;
}
