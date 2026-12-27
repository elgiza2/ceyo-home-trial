import { Suspense, lazy, useEffect, useState, type ReactNode } from "react";
import { BootFailed } from "@/components/common/BootFailed";
import { landingRedirect } from "@/config/domains";
import { captureGroupInvite } from "@/lib/people/inviteState";

/**
 * Shared client mount for the Ceyo SPA, used by both "/" and the "/$"
 * catch-all so the boot path is identical everywhere.
 *
 * Why the imports start at module scope: the boot side effects and the app
 * tree used to be fetched one after the other (boot → then the app chunk),
 * which meant two network round trips of blank screen before anything
 * painted. Kicking both off as soon as this module evaluates downloads them
 * in parallel, while the app tree still waits for boot to finish before it
 * renders, so ordering is unchanged.
 */
function loadChunk<T>(load: () => Promise<T>): Promise<T> {
  // A hung chunk import must reach BootFailed, never infinite black.
  const timed = () => Promise.race([
    load(),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("ChunkLoadError: boot timed out")), 10_000)),
  ]);
  return timed().catch(async (err) => {
    await new Promise((r) => setTimeout(r, 400));
    try {
      return await timed();
    } catch {
      if (typeof window !== "undefined" && !sessionStorage.getItem("chunk-reloaded")) {
        sessionStorage.setItem("chunk-reloaded", "1");
        window.location.reload();
      }
      throw err;
    }
  });
}

// Landing domains never load the app: leave before any app code is fetched.
const landingTo = typeof window !== "undefined" ? landingRedirect(window.location.host, window.location.pathname, window.location.search) : null;
if (landingTo) window.location.replace(landingTo);
const isClient = typeof window !== "undefined" && !landingTo;
if (isClient) captureGroupInvite();
const bootPromise = isClient ? loadChunk(() => import("@/lib/spaBoot")) : null;
// Start the approved preview file download now, in parallel with the boot
// and app chunks, instead of after the shell mounts (it was the last serial
// wait before first paint). App surfaces only; landing/auth never fetch it.
if (isClient && /^\/(welcome|settings|chat|index)?(\/|$)/.test(window.location.pathname))
  void import("@/pages/welcome/previewHtml").then((m) => m.loadPreviewHtml()).catch(() => {});
const appPromise = isClient ? loadChunk(() => import("@/lib/SpaApp")) : null;

const SpaAppLazy = lazy(async () => {
  await (bootPromise ?? loadChunk(() => import("@/lib/spaBoot")));
  // Telegram Mini App: finish initData auto-login BEFORE first app paint,
  // so users never see landing/welcome/registration flash.
  if (typeof window !== "undefined" && window.location.hostname === "telegram.ceyo.si") {
    let signedIn = false;
    try { const m = await import("@/lib/telegramAuth"); signedIn = await Promise.race([m.tryAutoLoginTelegram(), new Promise<boolean>((r) => setTimeout(() => r(false), 8000))]); } catch {}
    // Only leave auth/welcome when actually signed in: an explicit
    // sign-out lands on /auth and must not be rewritten back home.
    if (signedIn && /^\/(welcome|auth|pricing)(\/|$)/.test(window.location.pathname)) window.history.replaceState(window.history.state, "", "/");
  }
  return (appPromise ?? loadChunk(() => import("@/lib/SpaApp"))) as Promise<{
    default: React.ComponentType;
  }>;
});

/** `fallback` stays on screen (e.g. a server-rendered page) until the app has loaded. */
const BootSkeleton = () => (
  <div role="status" aria-label="Loading Ceyo" style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#fcfcfc", color: "#111", fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 700 }}>Ceyo</div>
);

export function SpaMount({ fallback = <BootSkeleton /> }: { fallback?: ReactNode } = {}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([bootPromise, appPromise]).catch(() => {
      // Never leave the screen stuck on the boot mark: surface a retry.
      if (!cancelled) setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (landingTo) return null;
  if (failed) return <BootFailed />;
  return (
    <Suspense fallback={fallback}>
      <SpaAppLazy />
    </Suspense>
  );
}
