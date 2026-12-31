/** Computer sign-in: the same rose-video screen as phones. */
import MobileAuthIntro from "@/components/mobile-showcase/MobileAuthIntro";

export interface DesktopAuthProps {
  signupEntry?: boolean;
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
  onTelegram?: () => void;
  telegramUser?: {first_name?:string;last_name?:string;username?:string;photo_url?:string}|null;
  onForgotPassword: () => void;
  onBack: () => void;
  error: string | null;
}

export default function DesktopAuth(p: DesktopAuthProps) {
  return (
    <MobileAuthIntro
      {...p}
      expanded
      googleWithEmail
      authMode={p.creatingPassword || p.signupEntry ? "signup" : "signin"}
      onEmail={() => undefined}
    />
  );
}
