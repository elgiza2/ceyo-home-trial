import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

/** Landing page for the app-connection window: tells the opener, then returns
 *  to the app by itself — closes the popup on web, deep-links into the
 *  Android app when there is no opener, and falls back to Settings → Apps.
 *  Language matches the user's app language (?lang= from the connect flow,
 *  then the stored choice, then the browser). */
export const Route = createFileRoute("/connected")({
  ssr: false,
  component: Connected,
  head: () => ({
    meta: [
      { title: "Account connected — Ceyo" },
      { name: "description", content: "Your app account is connected to Ceyo. You can return to your chat." },
      { property: "og:title", content: "Account connected — Ceyo" },
      { property: "og:description", content: "Your app account is connected to Ceyo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

export function connectedLang(search: string, stored: string | null, browser: string): "ar" | "en" {
  const q = new URLSearchParams(search).get("lang") || "";
  const pick = q || stored || browser || "en";
  return pick.toLowerCase().startsWith("ar") ? "ar" : "en";
}

function Connected() {
  const [failed, setFailed] = useState(false);
  const [ar, setAr] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const bad = /fail|error|denied/i.test(`${q.get("status") || ""}${q.get("error") || ""}`);
    setFailed(bad);
    let stored: string | null = null;
    try { stored = localStorage.getItem("ceyo_language") || localStorage.getItem("app_lang"); } catch { /* private mode */ }
    const lang = connectedLang(window.location.search, stored, navigator.language || "");
    setAr(lang === "ar");
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    try { window.opener?.postMessage({ type: "ceyo-connected", app: q.get("app"), ok: !bad }, window.location.origin); } catch { /* opener gone */ }
    const timer = window.setTimeout(() => {
      let sameTab = false;
      try { sameTab = sessionStorage.getItem("ceyo-connect-same-tab") === "1"; sessionStorage.removeItem("ceyo-connect-same-tab"); } catch { /* private mode */ }
      if (sameTab) { window.location.assign("/settings/apps"); return; }
      if (window.opener) { window.close(); return; }
      if (/android/i.test(navigator.userAgent)) {
        // intent:// with explicit package forces the return into the Ceyo
        // app (same pattern as /auth/native-return) instead of a chooser
        // or a dead custom-scheme page in the external browser.
        const params = new URLSearchParams({ app: q.get("app") || "", ok: bad ? "0" : "1" });
        window.location.assign(`intent://connected?${params}#Intent;scheme=ceyo;package=si.ceyo.app;end`);
        return;
      }
      window.location.assign("/settings/apps");
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <main className="grid min-h-screen place-items-center bg-background p-6 text-center text-foreground">
      <div>
        <h1 className="text-xl font-semibold">
          {failed ? (ar ? "الربط ما كملش" : "Connection didn't finish") : (ar ? "تم الربط ✓" : "Connected ✓")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {failed
            ? (ar ? "بنرجعك للتطبيق، جرب تاني من هناك." : "Taking you back to the app — try again from there.")
            : (ar ? "بنرجعك للمحادثة، الوكيل هيكمل لوحده." : "Taking you back to your chat — your bot will continue on its own.")}
        </p>
        <a href="/settings/apps" className="mt-4 inline-block text-sm underline">
          {ar ? "ارجع دلوقتي" : "Return now"}
        </a>
      </div>
    </main>
  );
}
