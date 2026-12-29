import { useEffect, useState } from "react";
import { WelcomeTour } from "./WelcomeTour";
import { getAuthState, subscribeAuthState } from "@/lib/authStore";
import { hasSeenWelcome, signupPathFromSearch, welcomeRedirect } from "@/lib/welcomeGate";
import { captureAttribution } from "@/lib/analytics/attribution";
import { COOKIES_ACCEPTED_EVENT } from "@/lib/analytics/consent";

/** A cached session hint (last user id / stored token), not proof of sign-in:
 *  an expired or revoked session leaves both behind, and treating the hint
 *  as signed-in bounced /welcome -> "/" -> guest entry in a loop with the
 *  pricing page's Start buttons (Dec 24, 2026). */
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

/** How long a cached-session visit waits for auth to resolve before it is
 *  treated as a guest, so a hung session read cannot blank /welcome. */
export const WELCOME_AUTH_WAIT_MS = 8_000;

/**
 * /welcome entry gate, shared by both routers. First-visit guests see the
 * tour, then Get Started continues to signup (plan/ref preserved). Returning
 * guests who finished Welcome skip straight to signup; signed-in users go
 * home and never see the tour here.
 */
export function WelcomeGate() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    // /welcome does not load the SPA observability boot, so capture
    // campaign attribution here (consent-gated inside) and again if the
    // visitor accepts cookies on this page.
    captureAttribution();
    const onAccept = () => captureAttribution();
    window.addEventListener(COOKIES_ACCEPTED_EVENT, onAccept);
    const search = window.location.search;
    let decided = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const decide = (signedIn: boolean) => {
      if (decided) return;
      decided = true;
      if (timer) clearTimeout(timer);
      const to = welcomeRedirect({ signedIn, seen: hasSeenWelcome(), search });
      if (to) { window.location.replace(to); return; }
      setShow(true);
    };
    const auth = getAuthState();
    if (auth.resolved) { decide(!!auth.userId); return () => window.removeEventListener(COOKIES_ACCEPTED_EVENT, onAccept); }
    // Unresolved: subscribe (this also bootstraps auth on the standalone
    // /welcome route). A real session that lands late still goes home —
    // or to the chosen plan — instead of staying on the tour.
    const unsub = subscribeAuthState((s) => {
      if (!s.resolved) return;
      if (!decided) decide(!!s.userId);
      else if (s.userId) window.location.replace(welcomeRedirect({ signedIn: true, seen: true, search }) ?? "/");
    });
    if (hasCachedSession()) {
      // Possibly signed in: wait for the real answer, but only so long.
      // A hung read must not send a still-signed-in visitor to signup.
      timer = setTimeout(() => {
        const latest = getAuthState();
        if (latest.resolved) { decide(!!latest.userId); return; }
        const to = welcomeRedirect({ signedIn: true, seen: true, search });
        if (to) window.location.replace(to);
      }, WELCOME_AUTH_WAIT_MS);
    } else {
      // No cached session: guest entry must not wait on a slow session read.
      decide(false);
    }
    return () => { window.removeEventListener(COOKIES_ACCEPTED_EVENT, onAccept); unsub(); if (timer) clearTimeout(timer); };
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
