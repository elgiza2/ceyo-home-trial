import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/ceyo/secureLogin.functions", () => ({ saveSecureVaultLogin: vi.fn(async () => ({ saved: true })) }));
import { SecureLoginCard } from "./SecureLoginCard";
describe("SecureLoginCard", () => {
  it("renders a password box, never a chat field", () => {
    render(<SecureLoginCard data={{ site: "github.com" }} ar onDone={() => {}} />);
    expect(screen.getByLabelText(/كلمة السر/)).toHaveAttribute("type", "password");
    expect(screen.getByLabelText(/الإيميل/)).toBeTruthy();
  });
  it("permanent password mode hides username", () => {
    render(<SecureLoginCard data={{ site: "", mode: "permanent_password" }} onDone={() => {}} />);
    expect(screen.getByText(/Permanent password/)).toBeTruthy();
    expect(screen.queryByLabelText(/Email or username/)).toBeNull();
  });
});
