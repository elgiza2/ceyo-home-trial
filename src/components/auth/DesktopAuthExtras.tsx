/** Desktop OTP / set-password / reset-password / forgot-password screens.
 *  Same centred card as DesktopAuth so the computer flow never drops into
 *  the phone layout mid-sign-in. Phone keeps MobileAuthExtras untouched. */
import { Eye, EyeOff } from "lucide-react";
import { useRef } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { t as authT, tf as authTf, useUserLang } from "@/lib/authI18n";
import "./desktop-auth.css";

export type DesktopExtraScreen =
  | "otp-signup" | "otp-2fa" | "otp-reset"
  | "set-password" | "reset-password" | "forgot-password";

interface Props {
  screen: DesktopExtraScreen;
  email: string;
  otpValues: string[];
  onOtpChange: (i: number, v: string) => void;
  onOtpKeyDown: (i: number, e: React.KeyboardEvent) => void;
  onOtpPaste: (e: React.ClipboardEvent<HTMLInputElement>, i: number) => void;
  newPassword: string;
  setNewPassword: (v: string) => void;
  showNewPassword: boolean;
  setShowNewPassword: (v: boolean) => void;
  isSubmitting: boolean;
  countdown: number;
  onResendOtp: () => void;
  onVerifyOtp?: () => void;
  onSubmitSetPassword: () => void;
  onSubmitResetPassword: () => void;
  onSubmitForgotPassword: () => void;
  onBack: () => void;
  error?: string | null;
}

const meta = (s: DesktopExtraScreen) => {
  switch (s) {
    case "otp-signup": return { title: authT("verifyEmailTitle"), sub: (e: string) => authTf("otpSubTemplate", { email: e }), cta: authT("createAccount") };
    case "otp-2fa": return { title: authT("twoFATitle"), sub: (e: string) => authTf("otp2faSubTemplate", { email: e }), cta: authT("signIn") };
    case "otp-reset": return { title: authT("verifyEmailTitle"), sub: (e: string) => authTf("otp2faSubTemplate", { email: e }), cta: authT("resetPassword") };
    case "set-password": return { title: authT("setPasswordTitle"), sub: () => authT("atLeast8"), cta: authT("createAccount") };
    case "reset-password": return { title: authT("chooseNewPasswordTitle"), sub: () => authT("atLeast8"), cta: authT("resetPassword") };
    case "forgot-password": return { title: authT("forgotTitle"), sub: (e: string) => authTf("forgotSubTemplate", { email: e }), cta: authT("sendResetCode") };
  }
};

export default function DesktopAuthExtras(p: Props) {
  useUserLang();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const m = meta(p.screen);
  const isOtp = p.screen.startsWith("otp-");
  const isPwd = p.screen === "set-password" || p.screen === "reset-password";
  const ready = isPwd ? p.newPassword.trim().length >= 8 : true;
  const submit = () => {
    if (p.isSubmitting) return;
    if (p.screen === "set-password") p.onSubmitSetPassword();
    else if (p.screen === "reset-password") p.onSubmitResetPassword();
    else if (p.screen === "forgot-password") p.onSubmitForgotPassword();
  };

  return (
    <main className="dauth">
      <header className="dauth-hero">
        <div className="dauth-top">
          <div className="dauth-logo">
            <span className="dauth-logo-tile"><BrandLogo alt="Ceyo" className="dauth-logo-img" /></span>
            <span className="dauth-wordmark">Ceyo</span>
          </div>
          <a className="dauth-back-site" href="https://ceyo.si">Back to Website</a>
        </div>
      </header>

      <section className="dauth-card">
        <form className="dauth-form" onSubmit={(e) => { e.preventDefault(); if (isOtp) p.onVerifyOtp?.(); else submit(); }}>
          <span className="dauth-form-logo"><BrandLogo alt="" className="dauth-logo-img" /></span>
          <h1 className="dauth-title">{m.title}</h1>
          <p className="dauth-subtitle">{m.sub(p.email)}</p>
          {p.error ? <div role="alert" aria-live="assertive" className="dauth-error">{p.error}</div> : null}

          {isOtp && (
            <div className="dauth-otp" role="group" aria-label={authT("verifyEmailTitle")} dir="ltr">
              {p.otpValues.map((v, i) => (
                <input
                  key={i}
                  ref={(el) => { refs.current[i] = el; }}
                  type="text" inputMode="numeric" pattern="[0-9]*" autoComplete="one-time-code"
                  name={i === 0 ? "otp" : `otp-${i}`}
                  maxLength={i === 0 ? p.otpValues.length : 1}
                  value={v}
                  aria-label={`Digit ${i + 1} of ${p.otpValues.length}`}
                  className={v ? "filled" : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/\D/g, "");
                    if (raw.length > 1) {
                      p.onOtpPaste({ preventDefault() {}, stopPropagation() {}, clipboardData: { getData: () => raw } } as unknown as React.ClipboardEvent<HTMLInputElement>, i);
                      return;
                    }
                    p.onOtpChange(i, raw);
                    if (raw && i < p.otpValues.length - 1) refs.current[i + 1]?.focus();
                  }}
                  onKeyDown={(e) => {
                    p.onOtpKeyDown(i, e);
                    if (e.key === "Backspace" && !p.otpValues[i] && i > 0) refs.current[i - 1]?.focus();
                    if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
                    if (e.key === "ArrowRight" && i < p.otpValues.length - 1) refs.current[i + 1]?.focus();
                  }}
                  onPaste={(e) => p.onOtpPaste(e, i)}
                  autoFocus={i === 0}
                  disabled={p.isSubmitting}
                />
              ))}
            </div>
          )}

          {isPwd && (
            <>
              <label className="dauth-label" htmlFor="dauth-new-password">{authT("passwordLabel")}</label>
              <div className="dauth-password-wrap">
                <input
                  id="dauth-new-password" className="dauth-input dauth-input-password"
                  type={p.showNewPassword ? "text" : "password"}
                  autoComplete="new-password" placeholder={authT("atLeast8")}
                  value={p.newPassword} onChange={(e) => p.setNewPassword(e.target.value)}
                  autoFocus disabled={p.isSubmitting} required minLength={8}
                />
                <button type="button" className="dauth-eye" aria-label={p.showNewPassword ? "Hide password" : "Show password"} onClick={() => p.setShowNewPassword(!p.showNewPassword)}>
                  {p.showNewPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>
            </>
          )}

          {p.screen === "forgot-password" && (
            <>
              <label className="dauth-label" htmlFor="dauth-forgot-email">{authT("emailLabel")}</label>
              <input id="dauth-forgot-email" className="dauth-input" type="email" value={p.email} disabled autoComplete="email" />
            </>
          )}

          {!isOtp && (
            <button type="submit" className="dauth-login" disabled={p.isSubmitting || !ready} aria-busy={p.isSubmitting || undefined}>
              {p.isSubmitting ? authT("checking") : m.cta}
            </button>
          )}

          {isOtp && p.otpValues.join("").length >= 6 && (
            <button type="submit" className="dauth-login" disabled={p.isSubmitting} aria-busy={p.isSubmitting || undefined}>
              {p.isSubmitting ? authT("verifying") : m.cta}
            </button>
          )}

          {isOtp && (
            <div className="dauth-resend" aria-live="polite">
              {p.isSubmitting ? (
                <span>{authT("verifying")}</span>
              ) : p.countdown > 0 ? (
                <span>{authTf("resendInSecondsTemplate", { n: p.countdown })}</span>
              ) : (
                <button type="button" className="dauth-footer-link" onClick={p.onResendOtp}>{authT("resendCode")}</button>
              )}
            </div>
          )}

          <p className="dauth-footer">
            <button type="button" className="dauth-footer-link" disabled={p.isSubmitting} onClick={p.onBack}>← {authT("back")}</button>
          </p>
        </form>
      </section>
    </main>
  );
}
