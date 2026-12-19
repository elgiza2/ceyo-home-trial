import { useEffect, useState } from "react";
import { WelcomeTour } from "./WelcomeTour";
import { getAuthState, subscribeAuthState } from "@/lib/authStore";
import { hasSeenWelcome, signupPathFromSearch, welcomeRedirect } from "@/lib/welcomeGate";

/** A cached Supabase session means signed-in even before auth resolves. */
const hasCachedSession = () => {
  try {
    if (localStorage.getItem("megsy_last_user_id")) return true;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith("sb-") && k.endsWith("-auth-token") && localStorage.getItem(k)) return true;
    }
  } catch { /* storage unavailable */ }
  return false;
};

/**
 * /welcome entry gate, shared by both routers. First-visit guests see the
 * tour, then Get Started continues to signup (plan/ref preserved). Returning
 * guests who finished Welcome skip straight to signup; signed-in users go
 * home and never see the tour here.
 */
export function WelcomeGate() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const search = window.location.search;
    const decide = (signedIn: boolean) => {
      const to = welcomeRedirect({ signedIn, seen: hasSeenWelcome(), search });
      if (to) { window.location.replace(to); return true; }
      setShow(true);
      return false;
    };
    if (hasCachedSession() || getAuthState().userId) { decide(true); return; }
    if (getAuthState().resolved) { decide(false); return; }
    // No cached session: guest entry must not wait on a slow session read.
    // If a real session still lands, send them home instead of the tour.
    decide(false);
    const unsub = subscribeAuthState((s) => { if (s.userId) window.location.replace("/"); });
    return () => { unsub(); };
  }, []);

  if (!show) return null;
  const ar = typeof navigator !== "undefined" && /^ar/i.test(navigator.language);
  return (
    <WelcomeTour
      ar={ar}
      force
      onDone={() => window.location.assign(signupPathFromSearch(window.location.search))}
    />
  );
}
