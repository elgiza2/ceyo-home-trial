import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/legacyClient";
import { isGiftCode, normalizeGiftCode, redeemGiftCard } from "@/lib/payments/giftCards";

/**
 * Public AppSumo redemption page (AppSumo codes flow).
 * AppSumo requires a page on our site where a buyer creates an account
 * (name, email, password) and enters their unique code — no card, no
 * phone. Before this page existed the only redeem UI sat behind sign-in
 * at /settings/gift-cards, so AppSumo's review hit
 * "can't connect to our partner's site".
 * Codes are the existing CEYO-XXXXX-XXXXX gift codes; redeem_gift_card
 * grants/extends the plan atomically and once.
 */
const PENDING_KEY = "ceyo:appsumo-pending-code";

export default function AppSumoRedeemPage() {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState(() =>
    typeof window !== "undefined"
      ? normalizeGiftCode(new URLSearchParams(window.location.search).get("code") || "")
      : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");

  const redeem = async (value: string) => {
    const result = await redeemGiftCard(value);
    try { sessionStorage.removeItem(PENDING_KEY); } catch { /* private mode */ }
    setStatus(
      `Your Ceyo ${result.plan} plan is active until ${new Date(result.current_period_end).toLocaleDateString()}. Open Ceyo and start your first bot.`,
    );
  };

  // Returning from the email-confirmation link with a pending code:
  // finish the redemption automatically once a session exists.
  useEffect(() => {
    let alive = true;
    (async () => {
      let pending = "";
      try { pending = sessionStorage.getItem(PENDING_KEY) || ""; } catch { /* ignore */ }
      if (!pending || !isGiftCode(pending)) return;
      const { data } = await supabase.auth.getSession();
      if (!alive || !data.session) return;
      setBusy(true);
      try { await redeem(pending); }
      catch (e) { if (alive) setError(e instanceof Error ? e.message : "This code could not be redeemed"); }
      finally { if (alive) setBusy(false); }
    })();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(""); setStatus("");
    if (!isGiftCode(code)) { setError("Enter a valid AppSumo code like CEYO-ABCDE-23456"); return; }
    setBusy(true);
    try {
      const { data: existing } = await supabase.auth.getSession();
      if (!existing.session) {
        if (mode === "signup") {
          const { data, error: signUpError } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: { full_name: name.trim() },
              emailRedirectTo: `${window.location.origin}/appsumo`,
            },
          });
          if (signUpError) throw signUpError;
          if (!data.session) {
            // Email confirmation required: keep the code and finish on return.
            try { sessionStorage.setItem(PENDING_KEY, normalizeGiftCode(code)); } catch { /* ignore */ }
            setStatus("Account created. Confirm your email from the message we sent, then this page will activate your code automatically.");
            return;
          }
        } else {
          const { error: signInError } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (signInError) throw signInError;
        }
      }
      await redeem(code);
    } catch (e) {
      setError(e instanceof Error ? e.message : "This code could not be redeemed");
    } finally {
      setBusy(false);
    }
  };

  const field = {
    width: "100%", height: 52, borderRadius: 14, border: "1px solid rgba(20,32,46,.18)",
    padding: "0 16px", fontSize: 16, fontFamily: "inherit", boxSizing: "border-box" as const,
    background: "#fff", color: "#14202E",
  };

  return (
    <main style={{
      minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center",
      padding: "56px 24px 40px", boxSizing: "border-box", color: "#14202E",
      fontFamily: "Inter, system-ui, sans-serif", background: "#F7F3EE",
    }}>
      <img src="/brand/ceyo-char-red.webp" alt="Ceyo" width={120} height={120} style={{ objectFit: "contain" }} />
      <h1 style={{ fontSize: 34, lineHeight: 1.15, margin: "16px 0 0", textAlign: "center" }}>
        Redeem your AppSumo code for Ceyo
      </h1>
      <p style={{ color: "rgba(20,32,46,.66)", fontSize: 15, lineHeight: 1.55, textAlign: "center", margin: "10px 0 0", maxWidth: 440 }}>
        Create your Ceyo account and enter the code from your AppSumo purchase.
        No card and no phone number needed.
      </p>

      <form onSubmit={submit} style={{ width: "100%", maxWidth: 420, marginTop: 28, display: "grid", gap: 12 }}>
        {mode === "signup" && (
          <input aria-label="Name" placeholder="Name" autoComplete="name" required
            value={name} onChange={(e) => setName(e.target.value)} style={field} />
        )}
        <input aria-label="Email" placeholder="Email" type="email" autoComplete="email" required
          value={email} onChange={(e) => setEmail(e.target.value)} style={field} />
        <input aria-label="Password" placeholder="Password" type="password" required minLength={8}
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          value={password} onChange={(e) => setPassword(e.target.value)} style={field} />
        <input aria-label="AppSumo code" placeholder="AppSumo code (CEYO-XXXXX-XXXXX)" required
          autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} style={field} />
        {error && <p role="alert" style={{ color: "#8C1D18", fontWeight: 600, margin: 0 }}>{error}</p>}
        {status && <p role="status" style={{ color: "#14632F", fontWeight: 600, margin: 0 }}>{status}</p>}
        <button type="submit" disabled={busy} style={{
          width: "100%", height: 56, border: 0, borderRadius: 999, cursor: "pointer",
          background: "#14202E", color: "#fff", fontSize: 16, fontWeight: 600, fontFamily: "inherit",
        }}>
          {busy ? "Activating…" : mode === "signup" ? "Create account and redeem" : "Sign in and redeem"}
        </button>
        <button type="button" onClick={() => setMode(mode === "signup" ? "signin" : "signup")} style={{
          width: "100%", height: 44, border: 0, background: "none", color: "#14202E",
          fontSize: 15, fontWeight: 500, cursor: "pointer", fontFamily: "inherit",
        }}>
          {mode === "signup" ? "Already have a Ceyo account? Sign in" : "New to Ceyo? Create an account"}
        </button>
      </form>
      <p style={{ color: "rgba(20,32,46,.58)", fontSize: 12.5, textAlign: "center", marginTop: 18, maxWidth: 440 }}>
        Each code works once and activates the plan from your AppSumo deal.
        Need help? <a href="mailto:hello@ceyo.si">hello@ceyo.si</a>
      </p>
    </main>
  );
}
