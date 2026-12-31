import type { NavigateFunction } from "react-router-dom";
import { safeInternalPath } from "@/lib/security/safeRedirect";

/**
 * Keep post-auth navigation inside the SPA. Full-page assignments are especially
 * disruptive in Android/TWA and installed-PWA contexts because they can reopen
 * the browser instead of returning to the app shell.
 */
export function getPostAuthPath(
  redirect: string | null | undefined,
  currentSearch = typeof window !== "undefined" ? window.location.search : "",
): string {
  const path = safeInternalPath(redirect) ?? "/chat";
  const source = new URLSearchParams(currentSearch).get("source");
  if (source !== "pwa") return path;
  const hashAt = path.indexOf("#");
  const base = hashAt >= 0 ? path.slice(0, hashAt) : path;
  const hash = hashAt >= 0 ? path.slice(hashAt) : "";
  if (new URLSearchParams(base.split("?")[1] || "").has("source")) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}source=pwa${hash}`;
}

export function navigateAfterAuth(
  navigate: NavigateFunction,
  redirect: string | null | undefined,
  currentSearch?: string,
) {
  navigate(getPostAuthPath(redirect, currentSearch), { replace: true });
}

export function absoluteAuthRedirect(
  redirect: string | null | undefined,
  currentSearch?: string,
): string {
  const destination = getPostAuthPath(redirect, currentSearch);
  // OAuth lands publicly; the destination is only followed after session verification.
  const params = new URLSearchParams({ oauth: "1", redirect: destination });
  // Keep a referral code through OAuth / email-confirmation round trips
  // (which may finish in another browser, where localStorage has no code);
  // authStore reads ?ref= on return and attributes it once signed in.
  const ref = new URLSearchParams(currentSearch ?? (typeof window !== "undefined" ? window.location.search : "")).get("ref")?.trim().toLowerCase();
  if (ref && /^[a-z0-9]{2,32}$/.test(ref)) params.set("ref", ref);
  const path = `/auth?${params}`;
  if (typeof window === "undefined") return path;
  return `${window.location.origin}${path}`;
}
