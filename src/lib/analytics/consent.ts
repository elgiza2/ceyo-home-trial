/**
 * @doc Cookie/analytics consent: the single opt-in gate for optional
 * tracking (GTM, Meta/TikTok pixels, Clarity, Mixpanel, AdRoll).
 *
 * Two stored flags, kept in sync by recordCookieChoice():
 * - "megsy_cookies_accepted" = "true" | "false" — read by the inline
 *   loader in src/routes/__root.tsx (which cannot import this module)
 *   and by the AdRoll gate there. Keep the key/value strings in sync.
 * - "ceyo_analytics_consent" = "granted" | "denied" — read here.
 *
 * No choice stored yet means NO consent: optional tracking must not load
 * until the visitor accepts in the cookie banner. Do-Not-Track always
 * wins, even over a stored acceptance.
 */

export const COOKIE_CHOICE_KEY = "megsy_cookies_accepted";
export const ANALYTICS_CONSENT_KEY = "ceyo_analytics_consent";
export const COOKIES_ACCEPTED_EVENT = "megsy:cookies-accepted";
export const COOKIES_REJECTED_EVENT = "megsy:cookies-rejected";

export type CookieChoice = "accepted" | "rejected" | null;

export function storedCookieChoice(): CookieChoice {
  try {
    const accepted = localStorage.getItem(COOKIE_CHOICE_KEY);
    if (accepted === "true") return "accepted";
    if (accepted === "false") return "rejected";
    const analytics = localStorage.getItem(ANALYTICS_CONSENT_KEY);
    if (analytics === "granted") return "accepted";
    if (analytics === "denied") return "rejected";
  } catch {
    /* storage unavailable: treat as no choice */
  }
  return null;
}

/** True only after an explicit accept, and never under Do-Not-Track. */
export function hasTrackingConsent(): boolean {
  try {
    if (typeof navigator !== "undefined" && navigator.doNotTrack === "1") return false;
  } catch {
    /* ignore */
  }
  return storedCookieChoice() === "accepted";
}

/** Persist the visitor's choice and notify the gated loaders. */
export function recordCookieChoice(accepted: boolean): void {
  try {
    localStorage.setItem(COOKIE_CHOICE_KEY, accepted ? "true" : "false");
    localStorage.setItem(ANALYTICS_CONSENT_KEY, accepted ? "granted" : "denied");
  } catch {
    /* storage unavailable: the event below still applies to this page */
  }
  try {
    window.dispatchEvent(
      new Event(accepted ? COOKIES_ACCEPTED_EVENT : COOKIES_REJECTED_EVENT),
    );
  } catch {
    /* ignore */
  }
}
