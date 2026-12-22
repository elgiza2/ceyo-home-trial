import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CheckoutBox } from "./CheckoutBox";
it("selecting a payment method starts details without a second Subscribe", () => {
  const onPay = vi.fn();
  render(<CheckoutBox name="Ceyo Plus" subtitle="Monthly" total="EGP 1079" kashier busy={false} error="" onPay={onPay} />);
  fireEvent.click(screen.getByRole("button", { name: /^Card/ }));
  expect(onPay).toHaveBeenCalledTimes(1);
  expect(onPay).toHaveBeenCalledWith("card");
});
it("cannot select a method before the country quote arrives", () => {
  const onPay = vi.fn();
  render(<CheckoutBox name="Ceyo Plus" subtitle="Monthly" total="…" kashier={null} busy={false} error="" onPay={onPay} />);
  fireEvent.click(screen.getByRole("button", { name: /^Card/ }));
  expect(onPay).not.toHaveBeenCalled();
});it("Egypt Kashier quotes offer Vodafone Cash next to card", () => {
  render(<CheckoutBox name="Ceyo Plus" subtitle="Monthly" total="EGP 350" kashier wallet busy={false} error="" onPay={vi.fn()} />);
  expect(screen.getByRole("button", { name: /Vodafone Cash/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Card/ })).toBeTruthy();
});
it("non-Egypt Kashier quotes offer card only — no Vodafone Cash, no Google Pay", () => {
  render(<CheckoutBox name="Ceyo Plus" subtitle="Monthly" total="EGP 970" kashier wallet={false} busy={false} error="" onPay={vi.fn()} />);
  expect(screen.queryByRole("button", { name: /Vodafone Cash/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Google Pay/ })).toBeNull();
  expect(screen.getByRole("button", { name: /^Card/ })).toBeTruthy();
});
it("while the quote loads, no provider-specific method is promised", () => {
  render(<CheckoutBox name="Ceyo Plus" subtitle="Monthly" total="…" kashier={null} busy={false} error="" onPay={vi.fn()} />);
  expect(screen.queryByRole("button", { name: /Vodafone Cash/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /Google Pay/ })).toBeNull();
});
