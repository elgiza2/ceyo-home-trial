import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  getSession: vi.fn(),
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
}));
const api = vi.hoisted(() => ({ redeem: vi.fn() }));

vi.mock("@/integrations/supabase/legacyClient", () => ({ supabase: { auth } }));
vi.mock("@/lib/payments/giftCards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payments/giftCards")>();
  return { ...actual, redeemGiftCard: api.redeem };
});

import AppSumoRedeemPage from "./AppSumoRedeemPage";

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  auth.getSession.mockResolvedValue({ data: { session: null } });
  auth.signUp.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
  auth.signInWithPassword.mockResolvedValue({ data: { session: { access_token: "t" } }, error: null });
  api.redeem.mockResolvedValue({ ok: true, plan: "plus", interval: "yearly", current_period_end: "2027-12-24T00:00:00Z" });
});

const fill = (code: string) => {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Buyer" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "buyer@example.com" } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText("AppSumo code"), { target: { value: code } });
};

describe("AppSumo redemption page", () => {
  it("shows product name with name/email/password/code and no card or phone field", () => {
    render(<AppSumoRedeemPage />);
    expect(screen.getByRole("heading", { name: /Redeem your AppSumo code for Ceyo/ })).toBeTruthy();
    expect(screen.getByLabelText("Name")).toBeTruthy();
    expect(screen.getByLabelText("Email")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByLabelText("AppSumo code")).toBeTruthy();
    expect(screen.queryByLabelText(/card|phone/i)).toBeNull();
  });

  it("creates the account then redeems the code once", async () => {
    render(<AppSumoRedeemPage />);
    fill("ceyo-ab12c-def34");
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    await waitFor(() => expect(api.redeem).toHaveBeenCalledWith("ceyo-ab12c-def34"));
    expect(auth.signUp).toHaveBeenCalledWith(expect.objectContaining({ email: "buyer@example.com" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/plan is active/);
  });

  it("rejects a malformed code before creating an account", async () => {
    render(<AppSumoRedeemPage />);
    fill("BAD");
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/valid AppSumo code/);
    expect(auth.signUp).not.toHaveBeenCalled();
    expect(api.redeem).not.toHaveBeenCalled();
  });

  it("keeps the code pending when email confirmation is required", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AppSumoRedeemPage />);
    fill("CEYO-AB12C-DEF34");
    fireEvent.click(screen.getByRole("button", { name: "Create account and redeem" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/Confirm your email/);
    expect(sessionStorage.getItem("ceyo:appsumo-pending-code")).toBe("CEYO-AB12C-DEF34");
    expect(api.redeem).not.toHaveBeenCalled();
  });
});
