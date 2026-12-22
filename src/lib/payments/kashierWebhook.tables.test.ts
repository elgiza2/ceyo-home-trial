import { beforeEach, describe, expect, it, vi } from "vitest";

/** handleKashierWebhook + savedCardFrom: signature verification and settlement. */

const rpc = vi.hoisted(() => vi.fn(async (name: string, _args?: unknown): Promise<{ data: unknown; error: unknown }> => ({
  data: name === "read_kashier_credentials" ? null : true, error: null,
})));
const order = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));
const updates = vi.hoisted(() => [] as Array<{ table: string; patch: unknown; id: string }>);
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc,
    from: (table: string) => ({
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: order.current }) }),
      }),
      update: (patch: unknown) => ({
        eq: (col: string, id: string) => ({
          eq: async () => {
            updates.push({ table, patch, id });
            return {};
          },
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/keys/providerKey.server", () => ({
  getProviderKey: async (p: string) => (p === "kashier_api_key" ? "secret-key" : p === "kashier_merchant_id" ? "MID-1" : null),
}));

import { PaymentsUnavailable, handleKashierWebhook, savedCardFrom } from "./kashier.server";

async function sign(data: Record<string, unknown>, signingKey = "secret-key", encode = false) {
  const keys = (data.signatureKeys as string[]).slice().sort();
  const msg = keys
    .map((k) => `${k}=${encode ? encodeURIComponent(String(data[k] ?? "")) : String(data[k] ?? "")}`)
    .join("&");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(signingKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return Array.from(new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(msg)))).map((b) => b.toString(16).padStart(2, "0")).join("");
}

beforeEach(() => {
  rpc.mockClear();
  updates.length = 0;
  order.current = null;
});

describe("savedCardFrom", () => {
  it.each([
    [{ cardDataToken: "tok-1" }, { token: "tok-1", agreement: "", masked: "" }],
    [{ cardToken: "tok-2" }, { token: "tok-2", agreement: "", masked: "" }],
    [{ card: { cardToken: "tok-3" } }, { token: "tok-3", agreement: "", masked: "" }],
    [{ response: { paymentMethod: { card: { cardToken: "tok-4", number: "5123********9876" } } } }, { token: "tok-4", agreement: "", masked: "5123********9876" }],
    [{ cardAgreementId: "agr-1" }, { token: "", agreement: "agr-1", masked: "" }],
    [{ agreementId: "agr-2" }, { token: "", agreement: "agr-2", masked: "" }],
    [{ agreement: { id: "agr-3" } }, { token: "", agreement: "agr-3", masked: "" }],
    [{ maskedCard: "411111******1234" }, { token: "", agreement: "", masked: "411111******1234" }],
    [{ card: { number: "5555********4444" } }, { token: "", agreement: "", masked: "5555********4444" }],
    [{}, { token: "", agreement: "", masked: "" }],
    [{ cardDataToken: null, cardToken: undefined, maskedCard: 0 }, { token: "", agreement: "", masked: "0" }],
  ])("savedCardFrom(%s) = %s", (input, expected) => {
    expect(savedCardFrom(input as Record<string, unknown>)).toEqual(expected);
  });
  it("prefers the first non-empty source in order", () => {
    expect(
      savedCardFrom({ cardDataToken: "first", cardToken: "second", card: { cardToken: "third" } }).token,
    ).toBe("first");
    expect(savedCardFrom({ cardDataToken: "  ", cardToken: "second" }).token).toBe("second");
  });
  it("trims whitespace from values", () => {
    expect(savedCardFrom({ cardDataToken: "  tok  ", maskedCard: "  4111  " })).toEqual({
      token: "tok",
      agreement: "",
      masked: "4111",
    });
  });
  it("stringifies non-string values", () => {
    expect(savedCardFrom({ cardDataToken: 123, maskedCard: 456 }).token).toBe("123");
    expect(savedCardFrom({ cardDataToken: 123, maskedCard: 456 }).masked).toBe("456");
  });
});

describe("handleKashierWebhook — signature", () => {
  const base = { merchantOrderId: "ceyo_1", status: "SUCCESS", amount: "500", currency: "EGP", signatureKeys: ["merchantOrderId", "status", "amount", "currency"] };
  it("rejects a request with no signatureKeys", async () => {
    const data = { merchantOrderId: "ceyo_1" };
    await expect(handleKashierWebhook(JSON.stringify({ data }), "abc")).resolves.toEqual({ ok: false, status: 401 });
  });
  it("rejects a request with an empty signature", async () => {
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), "")).resolves.toEqual({ ok: false, status: 401 });
  });
  it("rejects a wrong signature", async () => {
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), await sign(base, "wrong-key"))).resolves.toEqual({ ok: false, status: 401 });
  });
  it("accepts a correct signature", async () => {
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), await sign(base))).resolves.toEqual({ ok: true, status: 200 });
  });
  it("accepts an UPPERCASE signature", async () => {
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), (await sign(base)).toUpperCase())).resolves.toEqual({ ok: true, status: 200 });
  });
  it("accepts the URL-encoded candidate form", async () => {
    const data = { merchantOrderId: "ceyo_1", status: "SUCCESS", amount: "500", currency: "EGP", note: "a b&c", signatureKeys: ["merchantOrderId", "status", "amount", "currency", "note"] };
    await expect(handleKashierWebhook(JSON.stringify({ data }), await sign(data, "secret-key", true))).resolves.toEqual({ ok: true, status: 200 });
  });
  it("signs over the sorted keys, not the given order", async () => {
    const shuffled = { ...base, signatureKeys: ["currency", "amount", "status", "merchantOrderId"] };
    await expect(handleKashierWebhook(JSON.stringify({ data: shuffled }), await sign(shuffled))).resolves.toEqual({ ok: true, status: 200 });
  });
  it("ignores non-string entries in signatureKeys", async () => {
    const data = { ...base, signatureKeys: ["merchantOrderId", 42, null, "status", "amount", "currency"] };
    const sig = await sign({ ...base, signatureKeys: ["merchantOrderId", "status", "amount", "currency"] });
    await expect(handleKashierWebhook(JSON.stringify({ data }), sig)).resolves.toEqual({ ok: true, status: 200 });
  });
  it("throws on invalid JSON", async () => {
    await expect(handleKashierWebhook("not json", "abc")).rejects.toThrow();
  });
  it("throws PaymentsUnavailable when the credential store errors", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error("db down") });
    rpc.mockResolvedValueOnce({ data: null, error: new Error("db down") });
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), await sign(base))).rejects.toThrow(PaymentsUnavailable);
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), await sign(base))).rejects.toThrow("Kashier credential storage is unavailable");
  });
});

describe("handleKashierWebhook — settlement", () => {
  const base = { merchantOrderId: "ceyo_plan_1", status: "SUCCESS", amount: "500", currency: "EGP", signatureKeys: ["merchantOrderId", "status", "amount", "currency"] };
  it("returns 200 with no side effects for an unknown order", async () => {
    order.current = null;
    const res = await handleKashierWebhook(JSON.stringify({ data: base }), await sign(base));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
    expect(updates).toHaveLength(0);
  });
  it("settles an ordinary plan payment with the transaction id as ref", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, transactionId: "txn-99" };
    const res = await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(rpc).toHaveBeenCalledWith("settle_payment_order", { p_order: "ceyo_plan_1", p_ref: "txn-99" });
  });
  it("falls back to kashierOrderId, then the order id, for the settle ref", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const withKashierId = { ...base, kashierOrderId: "kash-1" };
    await handleKashierWebhook(JSON.stringify({ data: withKashierId }), await sign(withKashierId));
    expect(rpc).toHaveBeenCalledWith("settle_payment_order", { p_order: "ceyo_plan_1", p_ref: "kash-1" });
    rpc.mockClear();
    await handleKashierWebhook(JSON.stringify({ data: base }), await sign(base));
    expect(rpc).toHaveBeenCalledWith("settle_payment_order", { p_order: "ceyo_plan_1", p_ref: "ceyo_plan_1" });
  });
  it("treats a lowercase 'success' status as SUCCESS", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, status: "success" };
    await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(rpc).toHaveBeenCalledWith("settle_payment_order", expect.anything());
  });
  it("keeps the order pending (never failed) when the amount does not match", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, amount: "499" };
    const res = await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
    // Money may have moved: failed would invite a second payment.
    expect(updates).toHaveLength(0);
  });
  it("keeps the order pending when the currency does not match", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, currency: "USD" };
    await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
    expect(updates).toHaveLength(0);
  });
  it("accepts a lowercase currency in the webhook", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, currency: "egp" };
    await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(rpc).toHaveBeenCalledWith("settle_payment_order", expect.anything());
  });
  it("settles on the PAID success spelling, still amount-pinned", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, status: "PAID" };
    const res = await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(rpc).toHaveBeenCalledWith("settle_payment_order", expect.anything());
    const wrong = { ...base, status: "PAID", amount: "499" };
    rpc.mockClear();
    await handleKashierWebhook(JSON.stringify({ data: wrong }), await sign(wrong));
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
    expect(updates).toHaveLength(0);
  });
  it.each(["FAILURE", "FAILED", "failure", "DECLINED", "REJECT"])("marks the order failed on status %s", async (status) => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, status };
    const res = await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(updates).toHaveLength(1);
    expect(updates[0].patch).toEqual({ status: "failed" });
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
    updates.length = 0;
  });
  it("does nothing for a PENDING status", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    const data = { ...base, status: "PENDING" };
    const res = await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(updates).toHaveLength(0);
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
  });
  it("a trial_card order starts the card trial with the saved card and never settles", async () => {
    order.current = { id: "ceyo_trial_1", amount: 1, currency: "EGP", status: "pending", method: "trial_card" };
    const data = { merchantOrderId: "ceyo_trial_1", status: "SUCCESS", amount: "1", currency: "EGP", cardDataToken: "tok_9", cardAgreementId: "agr-9", maskedCard: "4111******1111", signatureKeys: ["merchantOrderId", "status", "amount", "currency"] };
    const res = await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(res).toEqual({ ok: true, status: 200 });
    expect(rpc).toHaveBeenCalledWith("start_card_trial", { p_order: "ceyo_trial_1", p_token: "tok_9", p_agreement: "agr-9", p_masked: "4111******1111" });
    expect(rpc).not.toHaveBeenCalledWith("settle_payment_order", expect.anything());
  });
  it("throws when settlement fails so Kashier retries instead of dropping a paid order", async () => {
    order.current = { id: "ceyo_plan_1", amount: 500, currency: "EGP", status: "pending", method: "card" };
    rpc.mockResolvedValueOnce({ data: null, error: null });
    rpc.mockResolvedValueOnce({ data: null, error: new Error("db down") });
    await expect(handleKashierWebhook(JSON.stringify({ data: base }), await sign(base))).rejects.toThrow("Payment settlement failed");
  });
  it("a trial_card order with a wrong amount does not start the trial", async () => {
    order.current = { id: "ceyo_trial_1", amount: 1, currency: "EGP", status: "pending", method: "trial_card" };
    const data = { merchantOrderId: "ceyo_trial_1", status: "SUCCESS", amount: "2", currency: "EGP", signatureKeys: ["merchantOrderId", "status", "amount", "currency"] };
    await handleKashierWebhook(JSON.stringify({ data }), await sign(data));
    expect(rpc).not.toHaveBeenCalledWith("start_card_trial", expect.anything());
    expect(updates).toHaveLength(0);
  });
});
