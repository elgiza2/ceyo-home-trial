import { useState } from "react";
import { Check, Loader2, Lock } from "lucide-react";
import { saveSecureVaultLogin } from "@/lib/ceyo/secureLogin.functions";

/** Secure account box inside chat. The password is sent only to the vault
 *  server function; it never enters the chat transcript or the model. */
export function SecureLoginCard({ data, ar, onDone, superseded }: {
  data: Record<string, unknown>; ar?: boolean; onDone: (message: string) => void;
  /** Later messages exist after this card: it was already handled, so it
   *  renders collapsed instead of asking for the account again. */
  superseded?: boolean;
}) {
  const site = String(data.site || "");
  const mode = data.mode === "permanent_password" ? "permanent_password" : "add_login";
  const [username, setUsername] = useState(String(data.username || ""));
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !password || (mode === "add_login" && !username.trim())) return;
    setBusy(true); setError("");
    try {
      await saveSecureVaultLogin({ data: { mode, site, username: username.trim(), password } });
      setPassword(""); setDone(true);
      onDone(mode === "permanent_password"
        ? "[Hand-off] I set my permanent password in the secure vault box. Use it for accounts you create for me (browser fill_vault, permanent_password), never ask me for it in chat, and continue the task."
        : `[Hand-off] I saved my ${site} login in the secure vault box. Sign in directly with browser fill_vault and continue the task from the exact step you stopped at. Do not ask me for email or password.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : (ar ? "معرفناش نحفظ، جرب تاني" : "Could not save; try again."));
    } finally { setBusy(false); }
  };
  if (done || superseded) return <div className="cx-card cx-handoff" role="status"><div className="cx-handoff-head"><span className="cx-app-icon"><Check size={20} /></span><span className="cx-app-text"><b>{done ? (ar ? "اتحفظ بأمان" : "Saved securely") : (ar ? `حساب ${site}` : `${site} account`)}</b><small>{done ? (ar ? "البوت بيكمل دلوقتي" : "Your bot is continuing") : (ar ? "الكارت ده اتعامل معاه خلاص" : "This card was already handled")}</small></span></div></div>;
  return (
    <form className="cx-card cx-handoff" onSubmit={submit} aria-label={ar ? "مربع إضافة حساب آمن" : "Secure account box"}>
      <div className="cx-handoff-head">
        <span className="cx-app-icon"><Lock size={20} /></span>
        <span className="cx-app-text">
          <b>{mode === "permanent_password" ? (ar ? "كلمة السر الدائمة" : "Permanent password") : (ar ? `حساب ${site}` : `${site} account`)}</b>
          <small>{mode === "permanent_password"
            ? (ar ? "للحسابات اللي البوت هيعملها ليك. بتتحفظ مشفرة في الخزنة، ومش بتظهر في الشات." : "For accounts your bot creates for you. Encrypted in the vault, never shown in chat.")
            : (ar ? "بيتحفظ مشفر في الخزنة، ومش بيظهر في الشات." : "Encrypted in the vault, never shown in chat.")}</small>
        </span>
      </div>
      {mode === "add_login" && <label className="cx-secure-field"><span>{ar ? "الإيميل أو اسم المستخدم" : "Email or username"}</span>
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" dir="ltr" required /></label>}
      <label className="cx-secure-field"><span>{ar ? "كلمة السر" : "Password"}</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "permanent_password" ? "new-password" : "current-password"} dir="ltr" required /></label>
      {error && <p role="alert">{error}</p>}
      <div className="cx-handoff-actions">
        <button type="submit" className="cx-handoff-main" disabled={busy || !password || (mode === "add_login" && !username.trim())}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Lock size={16} />}{ar ? "حفظ آمن وكمّل" : "Save securely & continue"}
        </button>
      </div>
    </form>
  );
}
