import { useEffect, useRef, useState } from "react";
import { Navigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { getAuthState, subscribeAuthState } from "@/lib/authStore";
import { cachedOwner, readCache } from "@/lib/offlineCache";
import { forgetOnboarded, isOnboarded, markOnboarded } from "@/lib/onboarded";


/** A hung account read must surface the retry screen, not pulse forever. */
const withTimeout = <T,>(promise: PromiseLike<T>, ms = 8_000): Promise<T> =>
  Promise.race([
    Promise.resolve(promise),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);

/** Sends signed-in users who haven't finished first-run setup to /onboarding. */
export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"wait" | "ok" | "setup" | "error">(() => {
    const id = getAuthState().userId || cachedOwner();
    if (id && readCache<boolean>("onboarded", id)) markOnboarded(id);
    return id && isOnboarded(id) ? "ok" : "wait";
  });
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);
  // Account switch while mounted: the previous account's "ok" must not
  // carry over. Re-run the check for the new account (instant only when
  // that account itself has a cached completion mark).
  const [authUserId, setAuthUserId] = useState<string | null>(() => getAuthState().userId);
  const authUserIdRef = useRef(authUserId);
  useEffect(() => {
    const unsubscribe = subscribeAuthState((auth) => {
      if (authUserIdRef.current === auth.userId) return;
      authUserIdRef.current = auth.userId;
      if (auth.userId && readCache<boolean>("onboarded", auth.userId)) markOnboarded(auth.userId);
      setState(auth.userId && isOnboarded(auth.userId) ? "ok" : "wait");
      setAuthUserId(auth.userId);
    });
    return () => { unsubscribe(); };
  }, []);
  useEffect(() => {
    let active = true;
    if (attempt > 0) setRetrying(true);
    void (async () => {
      let wasOnboarded = false;
      try {
        const { data, error } = await withTimeout(supabase.auth.getSession());
        if (error) throw error;
        const user = data.session?.user;
        if (!user) { if (active) setState("ok"); return; }
        wasOnboarded = isOnboarded(user.id);
        // A cached completion mark renders instantly (initial state), but
        // still verify in the background: accounts marked completed before
        // their username write landed must return to setup to pick a
        // handle, not stay home without one.
        const { data: p, error: profileError } = await withTimeout(supabase.from("profiles").select("onboarding_completed,username").eq("id", user.id).maybeSingle());
        if (profileError) throw profileError;
        const done = !!p?.onboarding_completed && !!p?.username?.trim();
        if (done) markOnboarded(user.id);
        else if (wasOnboarded) forgetOnboarded(user.id);
        if (active) setState(done ? "ok" : "setup");
      } catch {
        // A previously-verified account keeps its workspace on a transient
        // read failure instead of being replaced by the retry screen.
        if (active) setState(wasOnboarded ? "ok" : "error");
      }
      finally { if (active) setRetrying(false); }
    })();
    return () => { active = false; };
  }, [attempt, authUserId]);
  if (state === "setup") return <Navigate to="/onboarding" replace />;
  if (state === "error") return <main className="grid min-h-dvh place-content-center gap-4 bg-background p-6 text-foreground"><p role="alert">مش قادرين نحمّل حسابك دلوقتي. اتأكد من النت وجرّب تاني.</p><Button disabled={retrying} aria-busy={retrying || undefined} onClick={() => setAttempt((value) => value + 1)}>{retrying ? "بنجرّب…" : "جرّب تاني"}</Button></main>;
  return state === "ok" ? <>{children}</> : <div aria-label="Preparing workspace" role="status" className="grid min-h-dvh place-content-center gap-4 bg-background text-center text-foreground"><div className="text-2xl font-bold">Ceyo</div><div className="h-8 w-8 animate-pulse rounded-full bg-foreground/70 mx-auto" /><p>One moment…</p></div>;
}
