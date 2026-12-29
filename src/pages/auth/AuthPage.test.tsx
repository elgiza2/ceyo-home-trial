import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  nav: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  resend: vi.fn(),
  emailHasAccount: vi.fn(),
  toastSuccess: vi.fn(),
  toastMessage: vi.fn(),
}));

vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mocks.nav };
});
vi.mock("@/integrations/supabase/legacyClient", () => ({
  supabase: {
    auth: {
      signUp: mocks.signUp,
      signInWithPassword: mocks.signInWithPassword,
      signInWithOtp: mocks.signInWithOtp,
      verifyOtp: mocks.verifyOtp,
      resend: mocks.resend,
      getUser: vi.fn(async () => ({ data: { user: null }, error: null })),
      getSession: vi.fn(async () => ({ data: { session: null }, error: null })),
      signInWithOAuth: vi.fn(),
      updateUser: vi.fn(),
    },
  },
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, message: mocks.toastMessage, error: vi.fn() } }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/lib/theme", () => ({ forceDarkTheme: () => () => {} }));
vi.mock("@/hooks/usePrefetchOnIdle", () => ({ usePrefetchOnIdle: () => {} }));
vi.mock("@/components/common/SEOHead", () => ({ default: () => null }));
vi.mock("@/components/mobile-showcase/MobileAuthIntro", () => ({ default: () => null }));
vi.mock("@/components/auth/mobile/MobileAuthFlow", () => ({ default: () => null }));
vi.mock("@/components/auth/mobile/MobileAuthExtras", () => ({ default: () => null }));
vi.mock("@/components/auth/GoogleSignInButton", () => ({ GoogleSignInButton: () => null }));
vi.mock("@/components/brand/BrandLogo", () => ({ BrandLogo: () => null }));
vi.mock("@/lib/authStore", () => ({ subscribeAuthEvents: () => () => {} }));
vi.mock("@/lib/mfa", () => ({ getMfaRedirect: vi.fn(async () => null) }));
vi.mock("@/lib/authLookup.functions", () => ({ emailHasAccount: mocks.emailHasAccount }));
vi.mock("@/lib/native/googleAuth", () => ({
  listenNativeGoogle: vi.fn(async () => () => {}),
  startNativeOAuth: vi.fn(async () => false),
  startGoogleCredentialManager: vi.fn(async () => false),
}));
// Minimal desktop form double: same props AuthPage drives in production.
vi.mock("@/components/auth/DesktopAuth", () => ({
  default: (p: any) => (
    <div>
      <input aria-label="Email" value={p.email} onChange={(e) => p.setEmail(e.target.value)} />
      {p.showPasswordField && (
        <input aria-label="Password" value={p.password} onChange={(e) => p.setPassword(e.target.value)} />
      )}
      {p.error ? <div role="alert">{p.error}</div> : null}
      <button type="button" onClick={() => void p.onSubmitEmail()}>check-email</button>
      <button type="button" onClick={() => void p.onSubmitPassword()}>submit-password</button>
    </div>
  ),
}));

import AuthPage from "./AuthPage";

const enterEmailAndPassword = async (exists: boolean) => {
  mocks.emailHasAccount.mockResolvedValue({ known: true, exists });
  render(<MemoryRouter><AuthPage /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "new.user@ceyo.si" } });
  fireEvent.click(screen.getByText("check-email"));
  const password = await screen.findByLabelText("Password");
  fireEvent.change(password, { target: { value: "password123" } });
  fireEvent.click(screen.getByText("submit-password"));
};

describe("AuthPage — email confirmation journey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.verifyOtp.mockResolvedValue({ data: { session: { user: { id: "u1" } } }, error: null });
    mocks.resend.mockResolvedValue({ data: {}, error: null });
    mocks.signInWithOtp.mockResolvedValue({ data: {}, error: null });
  });
  afterEach(cleanup);

  it("signup with no session goes to the OTP step and verifies as signup, without a doomed password sign-in", async () => {
    mocks.signUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [{ id: "i1" }] }, session: null },
      error: null,
    });
    await enterEmailAndPassword(false);

    await screen.findByText("Verify your email");
    expect(mocks.signInWithPassword).not.toHaveBeenCalled();
    // Confirmation mail was just sent by signUp: resend is cooling down.
    expect(screen.getByText(/Resend in \d+s/)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.change(screen.getByLabelText("Digit 1 of 8"), { target: { value: "12345678" } });
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith(
      expect.objectContaining({ email: "new.user@ceyo.si", token: "12345678", type: "signup" }),
    ));
    await waitFor(() => expect(mocks.nav).toHaveBeenCalledWith("/", { replace: true }));
    // Verified account is not signed up a second time.
    expect(mocks.signUp).toHaveBeenCalledTimes(1);
  });

  it("password sign-in with an unconfirmed email resends the confirmation and lands on the OTP step", async () => {
    mocks.signInWithPassword.mockResolvedValue({
      data: {},
      error: { code: "email_not_confirmed", message: "Email not confirmed" },
    });
    await enterEmailAndPassword(true);

    await screen.findByText("Verify your email");
    await waitFor(() => expect(mocks.resend).toHaveBeenCalledWith(
      expect.objectContaining({ type: "signup", email: "new.user@ceyo.si" }),
    ));
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
    expect(screen.queryByText("Email not confirmed")).toBeNull();

    fireEvent.change(screen.getByLabelText("Digit 1 of 8"), { target: { value: "65432100" } });
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith(
      expect.objectContaining({ token: "65432100", type: "signup" }),
    ));
    await waitFor(() => expect(mocks.nav).toHaveBeenCalledWith("/", { replace: true }));
  });

  it("signup for an already-confirmed account (no identities, no session) goes to password sign-in, not OTP", async () => {
    mocks.signUp.mockResolvedValue({
      data: { user: { id: "u1", identities: [] }, session: null },
      error: null,
    });
    await enterEmailAndPassword(false);

    await waitFor(() => expect(mocks.toastMessage).toHaveBeenCalledWith(
      "This email already has an account",
      expect.anything(),
    ));
    expect(screen.queryByText("Verify your email")).toBeNull();
    expect(screen.getByLabelText("Password")).toBeTruthy();
  });

  it("already signed-in visitors leave the signup page for home", async () => {
    const { supabase } = await import("@/integrations/supabase/legacyClient");
    vi.mocked(supabase.auth.getSession).mockResolvedValue({
      data: { session: { user: { id: "u1" } } },
      error: null,
    } as never);
    render(<MemoryRouter initialEntries={["/auth?mode=signup"]}><AuthPage /></MemoryRouter>);
    await waitFor(() => expect(mocks.nav).toHaveBeenCalledWith("/", { replace: true }));
  });
});
