import { afterEach, describe, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  pending: [] as Array<{ purchaseToken: string; productId: string }>,
}));

vi.mock("@/lib/native/playBilling", () => ({
  isPlayApp: () => true,
  pendingPlayPurchases: async () => fixture.pending,
}));
vi.mock("@/integrations/supabase/legacyClient", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "fixture" } } }) } },
}));

import { recoverPlayPurchases } from "./playRestore";

describe("recoverPlayPurchases", () => {
  afterEach(() => vi.restoreAllMocks());

  it("with a productId, recovers only that product", async () => {
    fixture.pending = [
      { purchaseToken: "tok-plus-monthly", productId: "ceyo_plus_monthly" },
      { purchaseToken: "tok-pro-yearly", productId: "ceyo_pro_yearly" },
    ];
    const bodies: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: { body: string }) => {
      bodies.push(init.body);
      return { ok: true };
    }));
    await expect(recoverPlayPurchases("ceyo_pro_yearly")).resolves.toBe(1);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toContain("tok-pro-yearly");
  });

  it("without a productId, recovers everything pending", async () => {
    fixture.pending = [
      { purchaseToken: "tok-plus-monthly", productId: "ceyo_plus_monthly" },
      { purchaseToken: "tok-pro-yearly", productId: "ceyo_pro_yearly" },
    ];
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true })));
    await expect(recoverPlayPurchases()).resolves.toBe(2);
  });
});
