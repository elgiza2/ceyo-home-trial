import { Capacitor } from "@capacitor/core";
import { isNativeApp } from "./bridge";

/** True inside the Ceyo Android app (Capacitor build or the shipped
 *  WebView shell). OAuth/connect pages must open in the external browser
 *  (Custom Tab / system browser) there: Google and most providers refuse
 *  or break inside an embedded WebView. */
export function shouldUseExternalBrowser(): boolean {
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") return true;
  return isNativeApp();
}

export function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || !value) return false;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

/**
 * Open a real https URL in the external browser / Custom Tab.
 *
 * Never pre-open "about:blank" and navigate it later on Android: the
 * WebView shell hands window.open() to Chrome as a separate tab and the
 * returned Window handle cannot navigate that tab, so the user is stranded
 * on a blank page (owner screenshot Dec 19, 2026). The URL must be known
 * first, then opened directly.
 *
 * Returns "external" when a browser/tab was opened, "redirect" when the
 * current view had to navigate as a last resort.
 */
export async function openExternalBrowser(url: string): Promise<"external" | "redirect"> {
  if (!isHttpsUrl(url)) throw new Error("Connection link is unavailable. Try again.");
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    try {
      const { Browser } = await import("@capacitor/browser");
      await Browser.open({ url });
      return "external";
    } catch { /* plugin missing in this build: fall through to window.open */ }
  }
  const opened = window.open(url, "_blank", "noopener");
  if (opened) return "external";
  window.location.assign(url);
  return "redirect";
}
