/** Desktop-only sign-in / sign-up in Ceyo colours (black blob, white eyes,
 *  red-orange gradient) on the reference layout Hamza approved Dec 22, 2026.
 *  Rendered by AuthPage only when !isMobile — phone flow untouched. */
import { useState } from "react";
import { Eye, EyeOff, Monitor, MoonStar, Inbox } from "lucide-react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { t as authT } from "@/lib/authI18n";
import "./desktop-auth.css";

export interface DesktopAuthProps {
  creatingPassword: boolean;
  showPasswordField: boolean;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  isSubmitting: boolean;
  googleSubmitting: boolean;
  onSubmitEmail: () => void;
  onSubmitPassword: () => void;
  onGoogle: () => void;
  onForgotPassword: () => void;
  onBack: () => void;
  error: string | null;
}

export default function DesktopAuth(p: DesktopAuthProps) {
  const [remember, setRemember] = useState(true);
  const submit = () => (p.showPasswordField ? p.onSubmitPassword() : p.onSubmitEmail());
  const busy = p.isSubmitting || p.googleSubmitting;

  return (
    <div className="dauth">
      <section className="dauth-hero">
        <header className="dauth-top">
          <div className="dauth-logo">
            <span className="dauth-logo-tile"><BrandLogo alt="Ceyo" className="dauth-logo-img" /></span>
            <span className="dauth-wordmark">Ceyo</span>
          </div>
          <a className="dauth-back-site" href="https://ceyo.si">Back to Website</a>
        </header>
        <div className="dauth-pitch">
          <h2 className="dauth-headline">Your bots.<br />Whole projects.<br />Done for you.</h2>
          <p className="dauth-sub">Give Ceyo a goal and a team of personal AI bots plans it, builds it and keeps it moving — while you watch.</p>
          <ul className="dauth-points">
            <li><span><Monitor size={18} /></span>Every bot gets its own computer and screen</li>
            <li><span><MoonStar size={18} /></span>Routines that keep working on a schedule</li>
            <li><span><Inbox size={18} /></span>Free to start, no card — plans from $20/month, EGP 350 in Egypt</li>
          </ul>
        </div>
      </section>

      <section className="dauth-card">
        <form className="dauth-form" onSubmit={(e) => { e.preventDefault(); if (!busy) submit(); }}>
          <span className="dauth-form-logo"><BrandLogo alt="" className="dauth-logo-img" /></span>
          <h1 className="dauth-title">{p.creatingPassword ? authT("createAccount") : authT("welcomeBack")}</h1>
          <p className="dauth-subtitle">
            {p.creatingPassword
              ? "Create your account and hand your first project to your bots."
              : "Log in to your bots and pick up right where you left off."}
          </p>
          {p.error ? <div role="alert" aria-live="assertive" className="dauth-error">{p.error}</div> : null}

          <label className="dauth-label" htmlFor="dauth-email">{authT("emailLabel")}</label>
          <input
            id="dauth-email" className="dauth-input" type="email" placeholder="Input your email"
            value={p.email} onChange={(e) => p.setEmail(e.target.value)}
            autoComplete="email" inputMode="email" autoFocus={!p.showPasswordField}
            disabled={p.showPasswordField}
          />

          {p.showPasswordField && (
            <>
              <label className="dauth-label" htmlFor="dauth-password">{authT("passwordLabel")}</label>
              <div className="dauth-password-wrap">
                <input
                  id="dauth-password" className="dauth-input dauth-input-password"
                  type={p.showPassword ? "text" : "password"} placeholder="Input your password"
                  value={p.password} onChange={(e) => p.setPassword(e.target.value)}
                  autoComplete={p.creatingPassword ? "new-password" : "current-password"} autoFocus
                />
                <button type="button" className="dauth-eye" aria-label={p.showPassword ? "Hide password" : "Show password"} onClick={() => p.setShowPassword(!p.showPassword)}>
                  {p.showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {!p.creatingPassword && (
                <div className="dauth-options">
                  <label className="dauth-remember">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                    <span className="dauth-checkbox" aria-hidden>{remember ? "✓" : ""}</span>
                    Remember Me
                  </label>
                  <button type="button" className="dauth-forgot" onClick={p.onForgotPassword}>{authT("forgotPasswordLink")}</button>
                </div>
              )}
            </>
          )}

          <button type="submit" className="dauth-login" disabled={busy || !p.email.trim() || (p.showPasswordField && !p.password)}>
            {p.isSubmitting
              ? (p.showPasswordField ? authT("signingIn") : authT("checking"))
              : p.creatingPassword ? authT("createAccount")
              : p.showPasswordField ? authT("signIn") : authT("continue")}
          </button>

          <div className="dauth-divider"><span>Or continue with:</span></div>

          <button type="button" className="dauth-google" onClick={p.onGoogle} disabled={busy}>
            <svg viewBox="0 0 24 24" aria-hidden className="dauth-g">
              <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.7 2.9c2.3-2.1 3.7-5.1 3.7-8.8z"/>
              <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.8-5l-3.9 3C3.3 21.3 7.3 24 12 24z"/>
              <path fill="#FBBC05" d="M5.2 14.4c-.2-.7-.4-1.5-.4-2.4s.1-1.7.4-2.4l-3.9-3C.5 8.2 0 10 0 12s.5 3.8 1.3 5.4l3.9-3z"/>
              <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2C17.9 1.1 15.2 0 12 0 7.3 0 3.3 2.7 1.3 6.6l3.9 3c.9-2.8 3.6-4.9 6.8-4.9z"/>
            </svg>
            {p.googleSubmitting ? authT("signingIn") : authT("continueWithGoogle")}
          </button>

          <p className="dauth-footer">
            {p.showPasswordField ? (
              <button type="button" className="dauth-footer-link" onClick={p.onBack}>← {authT("back")}</button>
            ) : (
              <>Don’t have an account? <span className="dauth-footer-accent">Sign up here</span> — just enter your email.</>
            )}
          </p>
        </form>
      </section>
    </div>
  );
}
