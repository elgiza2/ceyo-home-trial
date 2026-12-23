import { afterEach, beforeEach, expect, it, vi } from "vitest";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { rpc } }));
vi.mock("@/lib/keys/providerKey.server", () => ({ getProviderKey: vi.fn() }));
import { createKashierOrder, subscriptionIntroEligible } from "./kashier.server";

beforeEach(() => {
  rpc.mockReset();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ rates: { EGP: 50 } })));
});
afterEach(() => vi.unstubAllGlobals());

const creds = { KASHIER_MERCHANT_ID: "fixture-merchant", KASHIER_PAYMENT_API_KEY: "fixture-secret" };

it("uses the atomic server order's $1 first-month amount, including PostgREST array rows", async () => {
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === "read_kashier_credentials"
    ? creds
    : [{ id: "existing-first-order", amount: 50, discount_percent: 95 }] }));
  const order = await createKashierOrder("owner", "plus", "monthly", "card", "https://example.org", false, "US");
  expect(order).toMatchObject({ orderId: "existing-first-order", amount: 50, discountPercent: 95 });
  // Full price $20 -> EGP 1000 at the fixture rate; intro is $1 -> EGP 50.
  expect(rpc).toHaveBeenCalledWith("create_kashier_intro_order", expect.objectContaining({ p_user: "owner", p_full_usd: 20, p_full_egp: 1000, p_intro_egp: 50, p_country: "US" }));
});
it("Egyptian first month is the EGP equivalent of $1; regular price stays EGP 350", async () => {
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === "read_kashier_credentials"
    ? creds
    : [{ id: "egypt-order", amount: 50, discount_percent: 95 }] }));
  const order = await createKashierOrder("owner", "plus", "monthly", "wallet", "https://example.org", false, "EG");
  expect(order).toMatchObject({ orderId: "egypt-order", amount: 50, currency: "EGP" });
  expect(rpc).toHaveBeenCalledWith("create_kashier_intro_order", expect.objectContaining({ p_full_usd: 20, p_full_egp: 350, p_intro_egp: 50, p_country: "EG" }));
});
it("yearly orders pass the full amount as intro so no discount can apply", async () => {
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === "read_kashier_credentials"
    ? creds
    : [{ id: "yearly-order", amount: 3500, discount_percent: 0 }] }));
  const order = await createKashierOrder("owner", "plus", "yearly", "card", "https://example.org", false, "EG");
  expect(order).toMatchObject({ amount: 3500, discountPercent: 0 });
  expect(rpc).toHaveBeenCalledWith("create_kashier_intro_order", expect.objectContaining({ p_interval: "yearly", p_full_egp: 3500, p_intro_egp: 3500 }));
});
it("creates a full-price one-time gift order without an intro subscription order", async () => {
  rpc.mockImplementation(async (name: string) => ({ error: null, data: name === "read_kashier_credentials"
    ? creds
    : { id: "gift-card" } }));
  const order = await createKashierOrder("owner", "plus", "monthly", "card", "https://example.org", true);
  expect(order).toMatchObject({ amount: 1000, discountPercent: 0, redirect: expect.stringMatching(/\/settings\/gift-cards\?order=ceyo_gift_/) });
  expect(rpc).toHaveBeenCalledWith("create_gift_card_order", expect.objectContaining({ p_user: "owner", p_amount: 1000, p_usd: 20, p_provider: "kashier", p_code: expect.stringMatching(/^CEYO-[A-Z0-9]{5}-[A-Z0-9]{5}$/) }));
  expect(rpc).not.toHaveBeenCalledWith("create_kashier_intro_order", expect.anything());
});
it("eligibility is monthly-only and fails closed when storage is unavailable", async () => {
  rpc.mockResolvedValue({ data: true, error: null });
  await expect(subscriptionIntroEligible("owner", "monthly")).resolves.toBe(true);
  await expect(subscriptionIntroEligible("owner", "yearly")).resolves.toBe(false);
  rpc.mockResolvedValue({ data: null, error: { message: "function subscription_intro_eligible does not exist" } });
  await expect(subscriptionIntroEligible("owner", "monthly")).rejects.toThrow("could not be verified");
  rpc.mockResolvedValue({ data: 50, error: null });
  await expect(subscriptionIntroEligible("owner", "monthly")).rejects.toThrow("could not be verified");
});
