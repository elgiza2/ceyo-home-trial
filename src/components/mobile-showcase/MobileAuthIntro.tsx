/** Sign-in and registration over the rose video, on phones and computers. */
import { ArrowLeft, Eye, EyeOff, Mail, Send } from "lucide-react";
import { AuthBackdrop } from "@/components/auth/AuthBackdrop";
import { useUserLang } from "@/lib/authI18n";
import { Button } from "@/components/ui/button";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

interface Props {
  onGoogle: () => void; onGithub?: () => void; onEmail: () => void; onBack?: () => void; onClose?: () => void; onTelegram?: () => void; telegramUser?: {first_name?:string;last_name?:string;username?:string;photo_url?:string}|null;
  expanded?: boolean; showPasswordField?: boolean; email?: string; setEmail?: (v: string) => void;
  password?: string; setPassword?: (v: string) => void; showPassword?: boolean; setShowPassword?: (v: boolean) => void;
  isSubmitting?: boolean; googleSubmitting?: boolean; onSubmitEmail?: () => void; onSubmitPassword?: () => void; onForgotPassword?: () => void; error?: string | null;
  authMode?: "signup" | "signin"; onAuthModeChange?: (mode: "signup" | "signin") => void;
  /** Computers have no entry screen: Google sits above the email field. */
  googleWithEmail?: boolean;
}
export default function MobileAuthIntro(p: Props) {
  const ar = useUserLang() === "ar-eg";
  const creating = p.authMode === "signup";
  const busy = p.isSubmitting || p.googleSubmitting;
  const tgName=[p.telegramUser?.first_name,p.telegramUser?.last_name].filter(Boolean).join(' ')||p.telegramUser?.username;
  const telegram = p.onTelegram ? <><Button variant="ghost" type="button" className="glass-btn" disabled={busy} onClick={p.onTelegram}>{p.telegramUser?.photo_url?<img src={p.telegramUser.photo_url} alt="" width={28} height={28} style={{borderRadius:'50%',objectFit:'cover'}} />:<Send size={20} />}<span>{tgName?`${ar?'التسجيل كـ':'Sign up as'} ${tgName}`:(ar ? "التسجيل باستخدام Telegram" : creating ? "Sign up with Telegram" : "Continue with Telegram")}</span></Button>{p.telegramUser?.username&&p.telegramUser.username!==tgName&&<p className="glass-note">@{p.telegramUser.username}</p>}</> : null;
  const google = <GoogleSignInButton className="glass-btn" label={ar ? "متابعة باستخدام Google" : "Continue with Google"} onClick={p.onGoogle} disabled={p.isSubmitting} loading={p.googleSubmitting} />;
  const emailLabel = ar ? "البريد الإلكتروني" : "Email address";
  const passwordLabel = ar ? "كلمة المرور" : "Password";
  return <>
    <AuthBackdrop />
    <main className="glass-auth" dir={ar ? "rtl" : "ltr"}>
      {p.expanded && p.onBack && (!p.googleWithEmail || p.showPasswordField) && <Button variant="ghost" type="button" className="glass-back" disabled={busy} onClick={p.onBack} aria-label={ar ? "رجوع" : "Back"}><ArrowLeft size={20} /></Button>}
      <h1 className="glass-auth-title">Ceyo</h1>
      <section className="glass-auth-column">
        {p.error && <p role="alert" className="glass-error">{p.error}</p>}
        {!p.expanded ? <>
          {!telegram && google}
          {telegram}
          {!telegram && <Button variant="ghost" type="button" className="glass-btn glass-primary" disabled={busy} onClick={p.onEmail}><Mail size={20} /><span>{ar ? "التسجيل بالبريد الإلكتروني" : "Continue with email"}</span></Button>}
        </> : <form className="glass-auth-column" onSubmit={e => { e.preventDefault(); if (!busy) (p.showPasswordField ? p.onSubmitPassword : p.onSubmitEmail)?.(); }}>
          {p.googleWithEmail && !p.showPasswordField && <>{!telegram && google}{telegram}</>}
          {p.showPasswordField
            ? <p className="glass-note" dir="ltr">{p.email}</p>
            : <input className="glass-input" type="email" name="email" aria-label={emailLabel} placeholder={emailLabel} autoComplete="email" value={p.email ?? ""} onChange={e => p.setEmail?.(e.target.value)} required disabled={busy} autoFocus dir="ltr" />}
          {p.showPasswordField && <div className="glass-password">
            <input className="glass-input" type={p.showPassword ? "text" : "password"} name="password" aria-label={passwordLabel} placeholder={creating ? (ar ? "كلمة مرور جديدة" : "New password") : passwordLabel} autoComplete={creating ? "new-password" : "current-password"} value={p.password ?? ""} onChange={e => p.setPassword?.(e.target.value)} required disabled={busy} autoFocus dir="ltr" />
            <Button variant="ghost" type="button" className="glass-eye" onClick={() => p.setShowPassword?.(!p.showPassword)} aria-label={ar ? (p.showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور") : (p.showPassword ? "Hide password" : "Show password")}>{p.showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</Button>
          </div>}
          {p.showPasswordField && !creating && <Button variant="ghost" type="button" className="glass-link" onClick={p.onForgotPassword}>{ar ? "نسيت كلمة المرور؟" : "Forgot password?"}</Button>}
          <Button variant="ghost" type="submit" className="glass-btn glass-primary" disabled={busy || !(p.showPasswordField ? p.password?.trim() : p.email?.trim())}>{p.isSubmitting ? (ar ? "لحظة…" : "Please wait…") : p.showPasswordField ? (creating ? (ar ? "أكمل" : "Continue") : (ar ? "تسجيل الدخول" : "Sign in")) : (ar ? "أكمل" : "Continue")}</Button>
        </form>}
        <p className="glass-legal">{ar ? "بالمتابعة أنت موافق على" : "By continuing you agree to our"} <a href="/terms">{ar ? "الشروط" : "Terms"}</a> {ar ? "و" : "and"} <a href="/privacy">{ar ? "سياسة الخصوصية" : "Privacy Policy"}</a>.</p>
      </section>
    </main>
  </>;
}
