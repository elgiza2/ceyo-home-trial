import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import MobileAuthIntro from "./MobileAuthIntro";

vi.mock("@/components/auth/AuthAgentOrbit", () => ({ default: () => null }));

describe("MobileAuthIntro provider/email submitting separation", () => {
  it("spins only the Google button while Google sign-in runs", () => {
    render(<MobileAuthIntro onGoogle={() => {}} onEmail={() => {}} googleSubmitting />);
    const google = screen.getByRole("button", { name: /Continue with Google/ });
    expect(google).toBeDisabled();
    expect(google).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("google-signin-spinner")).toBeInTheDocument();
    // Email is blocked (no racing sign-ins) but does not look busy itself.
    const email = screen.getByRole("button", { name: /Continue with email/ });
    expect(email).toBeDisabled();
    expect(email).not.toHaveAttribute("aria-busy", "true");
  });

  it("does not spin Google while the email form submits", () => {
    render(<MobileAuthIntro onGoogle={() => {}} onEmail={() => {}} isSubmitting expanded email="a@b.co" />);
    expect(screen.queryByTestId("google-signin-spinner")).not.toBeInTheDocument();
  });

  it("shows auth errors inline with role=alert", () => {
    render(<MobileAuthIntro onGoogle={() => {}} onEmail={() => {}} error="Sign-in took too long" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Sign-in took too long");
  });
});
