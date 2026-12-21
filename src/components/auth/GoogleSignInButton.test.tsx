import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { GoogleSignInButton } from "./GoogleSignInButton";

describe("GoogleSignInButton", () => {
  it("renders the label and the Google mark", () => {
    render(<GoogleSignInButton label="Continue with Google" onClick={() => {}} />);
    const btn = screen.getByRole("button", { name: "Continue with Google" });
    expect(btn).toBeInTheDocument();
    expect(btn.querySelector("svg")).not.toBeNull();
  });
  it("calls onClick", () => {
    const onClick = vi.fn();
    render(<GoogleSignInButton label="Sign in with Google" onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it("is disabled when disabled", () => {
    render(<GoogleSignInButton label="Google" onClick={() => {}} disabled />);
    expect(screen.getByRole("button", { name: "Google" })).toBeDisabled();
  });
  it("merges custom className", () => {
    render(<GoogleSignInButton label="Google" onClick={() => {}} className="w-full" />);
    expect(screen.getByRole("button", { name: "Google" })).toHaveClass("w-full", "ceyo-google-signin");
  });
  it("shows a spinner, stays labelled and blocks taps while loading", () => {
    const onClick = vi.fn();
    render(<GoogleSignInButton label="Continue with Google" onClick={onClick} loading />);
    const btn = screen.getByRole("button", { name: "Continue with Google" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    expect(screen.getByTestId("google-signin-spinner")).toBeInTheDocument();
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
  it("renders Arabic labels", () => {
    render(<GoogleSignInButton label="سجّل بجوجل" onClick={() => {}} />);
    expect(screen.getByRole("button", { name: "سجّل بجوجل" })).toBeInTheDocument();
  });
});
