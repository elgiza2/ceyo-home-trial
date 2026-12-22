import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const { mocks } = vi.hoisted(() => ({
  mocks: {
    nav: vi.fn(),
    getUser: vi.fn(),
    updateUser: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    isMobile: false,
  },
}));
vi.mock("react-router-dom", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react-router-dom")>();
  return { ...actual, useNavigate: () => mocks.nav };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: mocks.getUser, updateUser: mocks.updateUser } },
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError, success: mocks.toastSuccess } }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => mocks.isMobile }));
vi.mock("@/components/settings/SubShell", () => ({
  SubShell: ({ title, children }: { title: string; children: React.ReactNode }) => <div><h1>{title}</h1>{children}</div>,
  SubSection: ({ title, children }: { title: string; children: React.ReactNode }) => <section><h2>{title}</h2>{children}</section>,
  SubCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/profile/ProfileGlassShell", () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => <div><h1>{title}</h1>{children}</div>,
  GlassSection: ({ title, children }: { title: string; children: React.ReactNode }) => <section><h2>{title}</h2>{children}</section>,
  GlassCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  GlassRow: ({ label, hint }: { label: string; hint: string }) => <div>{label}: {hint}</div>,
  GlassField: ({ label, ...props }: { label: string; [k: string]: unknown }) => <label>{label}<input aria-label={label} {...(props as object)} /></label>,
  GlassPrimaryButton: ({ children, ...props }: { children: React.ReactNode; [k: string]: unknown }) => <button {...(props as object)}>{children}</button>,
  GlassSecondaryButton: ({ children, ...props }: { children: React.ReactNode; [k: string]: unknown }) => <button {...(props as object)}>{children}</button>,
}));

import ChangeEmailPage from "./ChangeEmailPage";

describe("ChangeEmailPage (desktop)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isMobile = false;
    mocks.getUser.mockResolvedValue({ data: { user: { email: "old@example.com" } } });
    mocks.updateUser.mockResolvedValue({ error: null });
  });
  afterEach(cleanup);

  const renderPage = () => render(<MemoryRouter><ChangeEmailPage /></MemoryRouter>);

  it("shows the current email", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText("old@example.com")).toBeTruthy());
    expect(screen.getByText("Change Email")).toBeTruthy();
  });

  it("shows a dash when there is no user", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    renderPage();
    expect(screen.getByText("—")).toBeTruthy();
  });

  it("rejects an empty email via Enter (the button is disabled while empty)", () => {
    renderPage();
    const input = screen.getByPlaceholderText("your-new@email.com");
    expect((screen.getByText("Update email") as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(mocks.toastError).toHaveBeenCalledWith("Please enter an email");
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it.each([
    ["plain"],
    ["a@b"],
    ["a b@c.com"],
    ["@x.com"],
  ])("rejects the invalid email %s", async (email) => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("your-new@email.com"), { target: { value: email } });
    fireEvent.click(screen.getByText("Update email"));
    expect(mocks.toastError).toHaveBeenCalledWith("Please enter a valid email");
  });

  it("rejects the current email", async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText("old@example.com")).toBeTruthy());
    fireEvent.change(screen.getByPlaceholderText("your-new@email.com"), { target: { value: "old@example.com" } });
    fireEvent.click(screen.getByText("Update email"));
    expect(mocks.toastError).toHaveBeenCalledWith("This is your current email");
  });

  it("updates the email and navigates on success", async () => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("your-new@email.com"), { target: { value: "new@example.com" } });
    fireEvent.click(screen.getByText("Update email"));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ email: "new@example.com" }, { emailRedirectTo: `${window.location.origin}/auth?oauth=1&redirect=%2Fsettings%2Fsecurity` }));
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Confirmation email sent to both addresses");
    expect(mocks.nav).toHaveBeenCalledWith("/settings/security");
  });

  it("toasts when the update fails", async () => {
    mocks.updateUser.mockResolvedValue({ error: new Error("Email taken") });
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("your-new@email.com"), { target: { value: "new@example.com" } });
    fireEvent.click(screen.getByText("Update email"));
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith("Email taken"));
    expect(mocks.nav).not.toHaveBeenCalled();
  });

  it("submits on Enter and cancels back to security", async () => {
    renderPage();
    fireEvent.change(screen.getByPlaceholderText("your-new@email.com"), { target: { value: "new@example.com" } });
    fireEvent.keyDown(screen.getByPlaceholderText("your-new@email.com"), { key: "Enter" });
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalled());
    fireEvent.click(screen.getByText("Cancel"));
    expect(mocks.nav).toHaveBeenCalledWith("/settings/security");
  });

  it("keeps the button disabled while the input is empty", () => {
    renderPage();
    expect((screen.getByText("Update email") as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("ChangeEmailPage (mobile)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.isMobile = true;
    mocks.getUser.mockResolvedValue({ data: { user: { email: "old@example.com" } } });
    mocks.updateUser.mockResolvedValue({ error: null });
  });
  afterEach(cleanup);

  it("renders the mobile shell and updates", async () => {
    render(<MemoryRouter><ChangeEmailPage /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText("Signed in as: old@example.com")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("New address"), { target: { value: "new@example.com" } });
    fireEvent.click(screen.getByText("Update email"));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ email: "new@example.com" }, { emailRedirectTo: `${window.location.origin}/auth?oauth=1&redirect=%2Fsettings%2Fsecurity` }));
  });
});
