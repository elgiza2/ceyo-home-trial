import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  user: { id: "user-1", email: "dev@example.com" } as { id: string; email: string } | null,
  plan: null as { plan: string; isPaid: boolean } | null,
  invalidate: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => () => ({}) }));
vi.mock("@/integrations/supabase/legacyClient", () => {
  const chain: Record<string, unknown> = {};
  chain.select = () => chain;
  chain.eq = () => chain;
  chain.update = () => chain;
  chain.order = () => chain;
  chain.limit = () => Promise.resolve({ data: [] });
  chain.then = (resolve: (v: { data: never[] }) => unknown) => Promise.resolve({ data: [] }).then(resolve);
  return {
    supabase: {
      auth: {
        getSession: async () => ({ data: { session: state.user ? { user: state.user } : null } }),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
        signOut: vi.fn(),
      },
      from: () => chain,
    },
  };
});
vi.mock("@/lib/effectivePlan", () => ({
  getActiveSubscriptionPlan: async () => state.plan,
  invalidateEffectivePlan: state.invalidate,
}));
// The real CheckoutSheet runs the Kashier/Dodo checkout and only calls
// onPaid after the server confirms payment; here we assert the page wires
// Choose to it instead of faking a selection.
vi.mock("@/components/billing/CheckoutSheet", () => ({
  CheckoutSheet: (props: { tier: string; interval: string; onPaid?: () => void; onClose: () => void }) => (
    <div role="dialog">
      {`checkout-${props.tier}-${props.interval}`}
      <button onClick={() => props.onPaid?.()}>Confirm paid</button>
      <button onClick={props.onClose}>Close checkout</button>
    </div>
  ),
}));

import { DevelopersPage } from "@/pages/sites/DevelopersPage";

const openBilling = async () => {
  render(<DevelopersPage />);
  fireEvent.click(await screen.findByRole("button", { name: "Billing" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  state.user = { id: "user-1", email: "dev@example.com" };
  state.plan = null;
});

describe("developer billing", () => {
  it("Choose opens the real checkout and never fakes a selection", async () => {
    await openBilling();
    expect(screen.getByText(/opens secure checkout/)).toBeTruthy();
    expect(screen.getByText(/activates only after the payment provider confirms/)).toBeTruthy();
    expect(screen.getByText(/from EGP 350\/month/)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Choose Pro" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("checkout-pro-monthly");
    expect(screen.queryByText(/selected for/)).toBeNull();
    expect(screen.queryByText(/We will confirm activation/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Confirm paid" }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Pro payment confirmed — it is now active on this account.",
    );
    expect(state.invalidate).toHaveBeenCalled();
  });

  it("shows the real current plan and disables choosing it again", async () => {
    state.plan = { plan: "plus", isPaid: true };
    await openBilling();
    expect(await screen.findByText(/Current plan:/)).toHaveTextContent("Plus");
    expect(screen.getByRole("button", { name: "Current plan" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Choose Plus" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Choose Ultra" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("checkout-ultra-monthly");
  });

  it("signed-out visitors get sign-in, not a dead Choose button", async () => {
    state.user = null;
    await openBilling();
    expect(await screen.findByText("Sign in for billing")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Choose/ })).toBeNull();
  });
});
