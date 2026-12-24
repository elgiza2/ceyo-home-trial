import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));
const api = vi.hoisted(() => ({ redeem: vi.fn() }));

vi.mock("@/integrations/supabase/legacyClient", () => ({ supabase: { auth } }));
vi.mock("@/lib/payments/giftCards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payments/giftCards")>();
  return { ...actual, redeemGiftCard: api.redeem };
});

import AppSumoRedeemPage from "./AppSumoRedeemPage";

const signedIn = (email: string) =>
  auth.getSession.mockResolvedValue({ data: { session: { access_token: "t", user: { email } } } });

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  localStorage.clear();
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.signUp.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
  auth.signInWithPassword.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
  auth.signOut.mockResolvedValue({ error: null });
  auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
  api.redeem.mockResolvedValue({ ok: true, plan: "plus", interval: "yearly", current_period_end: "2027-12-24T00:00:00Z" });
});

const fill = (code: string) => {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Buyer" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "buyer@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText("AppSumo code"), { target: { value: code } });
};

describe("AppSumo redemption page", () => {
  it("shows product name with name/email/password/code and no card or phone field", async () => {
    render(<AppSumoRedeemPage />);
    expect(screen.getByRole("heading", { name: /Redeem your AppSumo code for Ceyo/ })).toBeTruthy();
    expect(await screen.findByLabelText("Name")).toBeTruthy();
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByLabelText("AppSumo code")).toBeTruthy();
    expect(screen.queryByLabelText(/card|phone/i)).toBeNull();
  });

  it("creates the account then redeems the code once", async () => {
    render(<AppSumoRedeemPage />);
    await screen.findByLabelText("Name");
    fill("ceyo-ab12c-def34");
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    await waitFor(() => expect(api.redeem).toHaveBeenCalledWith("ceyo-ab12c-def34"));
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: "buyer@example.com" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/plan is active/);
    expect(localStorage.getItem("ceyo:appsumo-pending-code")).toBeNull(); // cleared after redeem
  });

  it("rejects a malformed code before creating an account", async () => {
    render(<AppSumoRedeemPage />);
    await screen.findByLabelText("Name");
    fill("BAD");
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid AppSumo code/);
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(api.redeem).not.toHaveBeenCalled();
  });

  it("keeps the code pending, bound to the email, when confirmation is required", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AppSumoRedeemPage />);
    await screen.findByLabelText("Name");
    fill("CEYO-AB12C-DEF34");
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Confirm your email/);
    const pending = JSON.parse(localStorage.getItem("ceyo:appsumo-pending-code") || "{}");
    expect(pending.code).toBe("CEYO-AB12C-DEF34");
    expect(pending.email).toBe("buyer@example.com");
    expect(pending.expiresAt).toBeGreaterThan(Date.now());
    expect(api.redeem).not.toHaveBeenCalled();
  });

  it("respects an existing session: no email/password, redeems to that account", async () => {
    signedIn("owner@example.com");
    render(<AppSumoRedeemPage />);
    expect(await screen.findByText(/Signed in as/)).toBeTruthy();
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.queryByLabelText("Password")).toBeNull();
    expect(screen.queryByLabelText("Name")).toBeNull();
    fireEvent.change(screen.getByLabelText("AppSumo code"), { target: { value: "CEYO-AB12C-DEF34" } });
    fireEvent.click(screen.getByRole("button", { name: "Redeem code" }));
    await waitFor(() => expect(api.redeem).toHaveBeenCalledTimes(1));
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("auto-redeems a pending code only when the returning email matches", async () => {
    localStorage.setItem("ceyo:appsumo-pending-code", JSON.stringify({
      code: "CEYO-AB12C-DEF34", email: "buyer@example.com", expiresAt: Date.now() + 60_000,
    }));
    signedIn("buyer@example.com");
    render(<AppSumoRedeemPage />);
    await waitFor(() => expect(api.redeem).toHaveBeenCalledWith("CEYO-AB12C-DEF34"));
    expect(localStorage.getItem("ceyo:appsumo-pending-code")).toBeNull();
  });

  it("never auto-redeems a pending code to a different account on a shared browser", async () => {
    localStorage.setItem("ceyo:appsumo-pending-code", JSON.stringify({
      code: "CEYO-AB12C-DEF34", email: "buyer@example.com", expiresAt: Date.now() + 60_000,
    }));
    signedIn("someone-else@example.com");
    render(<AppSumoRedeemPage />);
    expect(await screen.findByText(/waiting for a different account/)).toBeTruthy();
    expect(api.redeem).not.toHaveBeenCalled();
  });

  it("drops an expired pending code instead of redeeming it", async () => {
    localStorage.setItem("ceyo:appsumo-pending-code", JSON.stringify({
      code: "CEYO-AB12C-DEF34", email: "buyer@example.com", expiresAt: Date.now() - 1,
    }));
    signedIn("buyer@example.com");
    render(<AppSumoRedeemPage />);
    expect(await screen.findByText(/Signed in as/)).toBeTruthy();
    expect(api.redeem).not.toHaveBeenCalled();
    expect(localStorage.getItem("ceyo:appsumo-pending-code")).toBeNull();
  });

  it("shows a friendly message for an already-redeemed code", async () => {
    signedIn("owner@example.com");
    api.redeem.mockRejectedValue(new Error("This gift card is invalid, unpaid, or already redeemed"));
    render(<AppSumoRedeemPage />);
    await screen.findByText(/Signed in as/);
    fireEvent.change(screen.getByLabelText("AppSumo code"), { target: { value: "CEYO-AB12C-DEF34" } });
    fireEvent.click(screen.getByRole("button", { name: "Redeem code" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/already redeemed/);
  });
  it("rejects a whitespace-only name before creating an account", async () => {
    render(<AppSumoRedeemPage />);
    await screen.findByLabelText("Name");
    fill("CEYO-AB12C-DEF34");
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Enter your name/);
    expect(auth.signUp).not.toHaveBeenCalled();
  });

  it("caps field lengths so a 10k paste cannot reach the network", async () => {
    render(<AppSumoRedeemPage />);
    expect(await screen.findByLabelText("Name")).toHaveAttribute("maxLength", "80");
    expect(screen.getByLabelText("Email")).toHaveAttribute("maxLength", "254");
    expect(screen.getByLabelText("Password")).toHaveAttribute("maxLength", "128");
    expect(screen.getByLabelText("AppSumo code")).toHaveAttribute("maxLength", "32");
  });

});
