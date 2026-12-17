import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * Auth gateway for Shodi (شودى): sign in / register with the Ceyo account,
 * then hand a fresh device session back to the Shodi app.
 * Entry: https://app.ceyo.si/auth?mode=signup&redirect=/auth/shodi
 * The session returns through an explicit-package Android intent, so only
 * si.ceyo.waneesa can receive it. Contract: docs/cross-shodi-auth.md
 */
export const Route = createFileRoute("/auth/shodi")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Sign in to Shodi with Ceyo" },
    { name: "description", content: "Use your Ceyo account in Shodi. One account, both apps." },
    { name: "referrer", content: "no-referrer" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: ShodiGateway,
});

type State = "working" | "signed-out" | "ready" | "error";

function ShodiGateway() {
  const [state, setState] = useState<State>("working");
  const [target, setTarget] = useState<string | null>(null);
  const ar = typeof navigator !== "undefined" && navigator.language.toLowerCase().startsWith("ar");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { supabase } = await import("@/integrations/supabase/legacyClient");
        const { data } = await supabase.auth.getSession();
        const access = data.session?.access_token;
        if (!access) { if (!cancelled) setState("signed-out"); return; }
        const res = await fetch("/api/cross/device-session", {
          method: "POST",
          headers: { authorization: `Bearer ${access}` },
        });
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.accessToken || !body?.refreshToken) {
          if (!cancelled) setState(res.status === 401 ? "signed-out" : "error");
          return;
        }
        const params = new URLSearchParams({
          access_token: body.accessToken,
          refresh_token: body.refreshToken,
          expires_at: String(body.expiresAt ?? ""),
          email: body.email ?? "",
          plan: body.shodi?.plus ? "plus" : "free",
          ceyo_tier: body.ceyo?.tier ?? "",
        });
        const destination = `intent://auth/callback?${params}#Intent;scheme=si.ceyo.waneesa;package=si.ceyo.waneesa;end`;
        if (cancelled) return;
        setTarget(destination);
        setState("ready");
        window.location.assign(destination);
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <main className="min-h-dvh flex flex-col items-center justify-center gap-6 bg-background text-foreground px-6 text-center" dir={ar ? "rtl" : "ltr"}>
      <h1 className="text-3xl font-semibold">{ar ? "شودى × Ceyo" : "Shodi × Ceyo"}</h1>
      <p className="max-w-sm opacity-80">
        {ar
          ? "حساب واحد للتطبيقين. اشتراك Ceyo يفتح شودى Plus مجانًا، واشتراك شودى Plus يفتح Ceyo Plus مجانًا."
          : "One account, both apps. A Ceyo subscription unlocks Shodi Plus free, and Shodi Plus unlocks Ceyo Plus free."}
      </p>
      {state === "working" && <p role="status">{ar ? "بنجهز حسابك…" : "Preparing your account…"}</p>}
      {state === "signed-out" && (
        <Button onClick={() => { window.location.assign("/auth?mode=signup&redirect=/auth/shodi"); }}>
          {ar ? "سجل بحساب Ceyo" : "Sign in with Ceyo"}
        </Button>
      )}
      {state === "ready" && target && (
        <Button onClick={() => { window.location.assign(target); }}>
          {ar ? "ارجع لشودى" : "Return to Shodi"}
        </Button>
      )}
      {state === "error" && (
        <p role="alert">{ar ? "معرفناش نكمل تسجيل الدخول. جرّب تاني من شودى." : "We couldn't finish signing you in. Please try again from Shodi."}</p>
      )}
    </main>
  );
}
