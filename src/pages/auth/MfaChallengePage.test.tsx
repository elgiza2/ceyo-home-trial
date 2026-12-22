import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    nav: vi.fn(),
    listFactors: vi.fn(),
    challenge: vi.fn(),
    verify: vi.fn(),
    signOut: vi.fn(),
    signOutEverywhere: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
  },
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mocks.nav };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { mfa: { listFactors: mocks.listFactors, challenge: mocks.challenge, verify: mocks.verify }, signOut: mocks.signOut } },
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock("@/lib/signOutEverywhere", () => ({ signOutEverywhere: mocks.signOutEverywhere }));

import MfaChallengePage from "./MfaChallengePage";

function setupVerified() {
  mocks.listFactors.mockResolvedValue({
    data: { totp: [{ id: "factor-1", status: "verified" }, { id: "factor-2", status: "unverified" }] },
    error: null,
  });
  mocks.challenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
  mocks.verify.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.signOutEverywhere.mockResolvedValue(undefined);
}

describe("MfaChallengePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupVerified();
  });
  afterEach(cleanup);

  it("starts a challenge for the verified TOTP factor", async () => {
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalledWith({ factorId: "factor-1" }));
    expect(screen.getByText("Two-Factor Authentication")).toBeTruthy();
    expect(screen.getByText("Enter the 6-digit code from your authenticator app.")).toBeTruthy();
  });

  it("redirects when there is no verified factor", async () => {
    mocks.listFactors.mockResolvedValue({ data: { totp: [{ id: "f", status: "unverified" }] }, error: null });
    render(<MemoryRouter initialEntries={["/auth/mfa?redirect=/settings"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.nav).toHaveBeenCalledWith("/settings", { replace: true }));
    expect(mocks.challenge).not.toHaveBeenCalled();
  });

  it("rejects an external redirect instead of navigating to it", async () => {
    mocks.listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
    render(<MemoryRouter initialEntries={["/auth/mfa?redirect=https%3A%2F%2Fevil.example"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.nav).toHaveBeenCalledWith("/chat", { replace: true }));
  });

  it("defaults the redirect to /chat", async () => {
    mocks.listFactors.mockResolvedValue({ data: { totp: [] }, error: null });
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.nav).toHaveBeenCalledWith("/chat", { replace: true }));
  });

  it("shows an inline error with Retry when listing factors fails", async () => {
    mocks.listFactors.mockResolvedValue({ data: null, error: new Error("mfa down") });
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("mfa down");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verify" })).toBeDisabled();
  });

  it("shows an inline error with Retry when the challenge fails", async () => {
    mocks.challenge.mockResolvedValue({ data: null, error: new Error("no challenge") });
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent("no challenge");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("keeps Verify disabled until 6 digits are entered", async () => {
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalled());
    const btn = screen.getByText("Verify");
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "123" } });
    expect((btn as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "123456" } });
    expect((btn as HTMLButtonElement).disabled).toBe(false);
  });

  it("strips non-digits and caps the code at 6 characters", async () => {
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "12a34b567890" } });
    expect((screen.getByPlaceholderText("000000") as HTMLInputElement).value).toBe("123456");
  });

  it("verifies and navigates to the redirect on success", async () => {
    render(<MemoryRouter initialEntries={["/auth/mfa?redirect=/chat"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "123456" } });
    fireEvent.click(screen.getByText("Verify"));
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith({ factorId: "factor-1", challengeId: "challenge-1", code: "123456" }));
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Verified");
    expect(mocks.nav).toHaveBeenCalledWith("/chat", { replace: true });
  });

  it("verifies on Enter", async () => {
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "654321" } });
    fireEvent.keyDown(screen.getByPlaceholderText("000000"), { key: "Enter" });
    await waitFor(() => expect(mocks.verify).toHaveBeenCalledWith(expect.objectContaining({ code: "654321" })));
  });

  it("toasts an error when verification fails", async () => {
    mocks.verify.mockResolvedValue({ error: new Error("Wrong code") });
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalled());
    fireEvent.change(screen.getByPlaceholderText("000000"), { target: { value: "000000" } });
    fireEvent.click(screen.getByText("Verify"));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Wrong code"));
    expect(mocks.nav).not.toHaveBeenCalled();
  });

  it("signs out through the shared reliable path on cancel", async () => {
    render(<MemoryRouter initialEntries={["/auth/mfa"]}><MfaChallengePage /></MemoryRouter>);
    await waitFor(() => expect(mocks.challenge).toHaveBeenCalled());
    fireEvent.click(screen.getByText("Cancel and sign out"));
    await waitFor(() => expect(mocks.signOutEverywhere).toHaveBeenCalledWith("/auth"));
  });

  it("does not enter the app when only a non-TOTP factor is verified", async () => {
    mocks.listFactors.mockResolvedValue({
      data: { totp: [], phone: [{ id: "phone-1", status: "verified" }], all: [{ id: "phone-1", status: "verified" }] },
      error: null,
    });
    render(<MemoryRouter initialEntries={["/auth/mfa?redirect=/settings"]}><MfaChallengePage /></MemoryRouter>);
    expect(await screen.findByRole("alert")).toHaveTextContent(/can't be completed here/);
    expect(mocks.nav).not.toHaveBeenCalled();
    expect(mocks.challenge).not.toHaveBeenCalled();
  });
});
