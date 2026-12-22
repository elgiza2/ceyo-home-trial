import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Wallet request-to-pay: an unknown outcome must return the pending
 * order for polling, never an error that invites a second request. */

const rpc = vi.hoisted(() => vi.fn());
const updates = vi.hoisted(() => [] as Array<{ patch: unknown; eqs: unknown[][] }>);
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc,
    from: () => ({
      update: (patch: unknown) => {
        const eqs: unknown[][] = [];
        const chain: Record<string, unknown> = {
          eq: (col: string, val: unknown) => {
            eqs.push([col, val]);
            updates.push({ patch, eqs });
            return chain;
          },
          then: (resolve: (v: unknown) => void) => resolve({}),
        };
        return chain;
      },
    }),
  },
}));
vi.mock("@/lib/keys/providerKey.server", () => ({
  getProviderKey: async (p: string) =>
    p === "kashier_api_key" ? "secret-key" : p === "kashier_merchant_id" ? "MID-1" : null,
}));

import { requestKashierWallet } from "./kashier.server";

beforeEach(() => {
  updates.length = 0;
  rpc.mockReset();
  rpc.mockImplementation(async (name: string) => ({
    error: null,
    data:
      name === "read_kashier_credentials"
        ? { KASHIER_MERCHANT_ID: "MID-1", KASHIER_PAYMENT_API_KEY: "secret-key" }
        : [{ id: "ceyo_wallet_1", amount: 175, discount_percent: 50 }],
  }));
});
afterEach(() => vi.unstubAllGlobals());

describe("requestKashierWallet outcome safety", () => {
  it("network failure after order creation returns the pending order to poll", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("socket hang up"); }));
    const res = await requestKashierWallet(
      "owner", "o@example.com", "plus", "monthly", "01012345678", "https://example.org", false, "EG",
    );
    expect(res).toMatchObject({ orderId: "ceyo_wallet_1", pending: true });
    expect(updates).toHaveLength(0);
  });

  it("explicit Kashier failure throws and only fails a still-pending order", async () => {
    vi.stubGlobal("fetch", vi.fn(async () =>
      Response.json({ status: "FAILURE", messages: { en: "Wallet not found" } })));
    await expect(requestKashierWallet(
      "owner", "o@example.com", "plus", "monthly", "01012345678", "https://example.org", false, "EG",
    )).rejects.toThrow("Wallet not found");
    expect(updates.at(-1)?.patch).toEqual({ status: "failed" });
    expect(updates.at(-1)?.eqs).toContainEqual(["status", "pending"]);
  });
});
