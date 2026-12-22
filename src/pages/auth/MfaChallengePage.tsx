/** @doc Multi-factor authentication challenge during sign-in. */
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Shield } from "lucide-react";
import { sanitizeErrorMessage } from "@/lib/sanitizeError";
import { safeInternalPath } from "@/lib/security/safeRedirect";
import { withTimeout } from "@/lib/chat/chatStability";
import { signOutEverywhere } from "@/lib/signOutEverywhere";

const MfaChallengePage = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = safeInternalPath(params.get("redirect")) || "/chat";
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const ready = !!factorId && !!challengeId;

  useEffect(() => {
    let cancelled = false;
    setInitError(null);
    (async () => {
      try {
        const { data, error } = await withTimeout(supabase.auth.mfa.listFactors(), 15_000, "Starting 2FA timed out");
        if (error) throw error;
        const totp = (data?.totp || []).find((f: any) => f.status === "verified");
        if (!totp) {
          // A verified non-TOTP factor (phone/WebAuthn enrolled elsewhere)
          // still requires aal2 on the server: entering the app would only
          // fail every API call, and must not look like MFA was satisfied.
          const otherVerified = [...((data as any)?.all || []), ...((data as any)?.phone || []), ...((data as any)?.webauthn || [])]
            .some((f: any) => f?.status === "verified");
          if (otherVerified) {
            if (!cancelled) setInitError("This account's two-factor method can't be completed here. Sign out and contact support to recover access.");
            return;
          }
          if (!cancelled) navigate(redirect, { replace: true });
          return;
        }
        if (cancelled) return;
        setFactorId(totp.id);
        const { data: ch, error: chErr } = await withTimeout(supabase.auth.mfa.challenge({ factorId: totp.id }), 15_000, "Starting 2FA timed out");
        if (chErr) throw chErr;
        if (!cancelled) setChallengeId(ch.id);
      } catch (e: any) {
        // Inline + Retry: a toast alone left Verify silently disabled.
        if (!cancelled) setInitError(sanitizeErrorMessage(e, "Failed to start 2FA challenge"));
      }
    })();
    return () => { cancelled = true; };
  }, [navigate, redirect, attempt]);

  const verify = async () => {
    if (!factorId || !challengeId || code.length !== 6) return;
    setBusy(true);
    try {
      const { error } = await withTimeout(supabase.auth.mfa.verify({ factorId, challengeId, code }), 30_000, "Verification timed out. Check your connection and try again.");
      if (error) throw error;
      toast.success("Verified");
      navigate(redirect, { replace: true });
    } catch (e: any) {
      toast.error(sanitizeErrorMessage(e, "Invalid code"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh grid place-items-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border bg-card p-6 text-center shadow-sm">
        <Shield className="mx-auto h-12 w-12 text-primary" />
        <h1 className="text-xl font-bold">Two-Factor Authentication</h1>
        <p className="text-sm text-muted-foreground">
          Enter the 6-digit code from your authenticator app.
        </p>
        {initError ? (
          <div role="alert" className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            <p>{initError}</p>
            <button type="button" className="font-semibold underline" onClick={() => setAttempt((v) => v + 1)}>Try again</button>
          </div>
        ) : !ready ? <p role="status" className="text-sm text-muted-foreground">Preparing verification…</p> : null}
        <input
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
          onKeyDown={(e) => e.key === "Enter" && verify()}
          placeholder="000000"
          className="w-full rounded-xl border bg-muted/40 px-4 py-3 text-center text-2xl tracking-[0.5em] font-bold outline-none focus:ring-2 focus:ring-primary/30"
          autoFocus
        />
        <button
          onClick={verify}
          disabled={busy || !ready || code.length !== 6}
          className="w-full rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
        >
          {busy ? "Verifying…" : !ready && !initError ? "Preparing…" : "Verify"}
        </button>
        <button
          onClick={() => { void signOutEverywhere("/auth"); }}
          className="w-full text-xs text-muted-foreground hover:text-foreground"
        >
          Cancel and sign out
        </button>
      </div>
    </div>
  );
};

export default MfaChallengePage;
