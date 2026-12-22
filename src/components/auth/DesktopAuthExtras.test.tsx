import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import DesktopAuthExtras from "./DesktopAuthExtras";

const base = {
  email: "user@example.com",
  otpValues: ["", "", "", "", "", ""],
  onOtpChange: vi.fn(),
  onOtpKeyDown: vi.fn(),
  onOtpPaste: vi.fn(),
  newPassword: "",
  setNewPassword: vi.fn(),
  showNewPassword: false,
  setShowNewPassword: vi.fn(),
  isSubmitting: false,
  countdown: 0,
  onResendOtp: vi.fn(),
  onSubmitSetPassword: vi.fn(),
  onSubmitResetPassword: vi.fn(),
  onSubmitForgotPassword: vi.fn(),
  onBack: vi.fn(),
  error: null,
};

describe("DesktopAuthExtras", () => {
  afterEach(cleanup);

  it("renders the OTP step in the desktop card with labelled digits and resend", () => {
    render(<DesktopAuthExtras {...base} screen="otp-signup" />);
    expect(document.querySelector(".dauth-card")).toBeTruthy();
    expect(screen.getByLabelText("Digit 1 of 6")).toBeTruthy();
    expect(screen.getByLabelText("Digit 6 of 6")).toBeTruthy();
    fireEvent.click(screen.getByText(/resend/i));
    expect(base.onResendOtp).toHaveBeenCalled();
  });

  it("renders set-password with a labelled new-password field and submit", () => {
    render(<DesktopAuthExtras {...base} screen="set-password" newPassword="long-enough" />);
    const input = document.querySelector("#dauth-new-password") as HTMLInputElement;
    expect(input).toBeTruthy();
    expect(input.autocomplete).toBe("new-password");
    fireEvent.submit(input.closest("form")!);
    expect(base.onSubmitSetPassword).toHaveBeenCalled();
  });

  it("announces errors and shows the countdown instead of resend", () => {
    render(<DesktopAuthExtras {...base} screen="otp-reset" countdown={30} error="Wrong code" />);
    expect(screen.getByRole("alert").textContent).toContain("Wrong code");
    expect(screen.queryByText(/resend code/i)).toBeNull();
  });
});
