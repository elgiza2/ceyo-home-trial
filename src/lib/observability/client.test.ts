import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Browser funnel layer: consent gate, dedupe ids, identify merge. */
const USER = "123e4567-e89b-12d3-a456-426614174000";
const USER2 = "223e4567-e89b-12d3-a456-426614174000";

async function loadClient() {
  vi.resetModules();
  return import("./client");
}

function sentBatches(fetchFn: ReturnType<typeof vi.fn>) {
  return fetchFn.mock.calls.map((c) => JSON.parse(String((c[1] as { body: string }).body)));
}

describe("observability client", () => {
  let fetchFn: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(navigator, "doNotTrack", { value: null, configurable: true });
    vi.stubEnv("VITE_MIXPANEL_TOKEN", "test-token");
    fetchFn = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchFn);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends nothing before consent or under DNT", async () => {
    const { track } = await loadClient();
    track("page_view");
    localStorage.setItem("ceyo_analytics_consent", "granted");
    Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true });
    track("page_view");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("trackOnce uses the server funnel-once insert id and fires once", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    const { trackOnce, identify } = await loadClient();
    identify(USER);
    trackOnce("first_task", USER);
    trackOnce("first_task", USER);
    await vi.advanceTimersByTimeAsync(10_000);
    const events = sentBatches(fetchFn).flat();
    const first = events.filter((e: { event: string }) => e.event === "first_task");
    expect(first).toHaveLength(1);
    expect(first[0].properties.$insert_id).toBe(`first_task:${USER}`);
    expect(first[0].properties.distinct_id).toBe(USER);
  });

  it("props cannot override identity or dedupe fields", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    const { track, identify } = await loadClient();
    identify(USER);
    track("payment_completed", { distinct_id: "spoofed", $insert_id: "spoofed", amount: 350 }, "payment:order-1");
    await vi.advanceTimersByTimeAsync(10_000);
    const ev = sentBatches(fetchFn).flat().find((e: { event: string }) => e.event === "payment_completed");
    expect(ev.properties.distinct_id).toBe(USER);
    expect(ev.properties.$insert_id).toBe("payment:order-1");
    expect(ev.properties.amount).toBe(350);
  });

  it("identify merges anon into user once; account switch rotates anon", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    const { track, identify } = await loadClient();
    track("page_view"); // creates anon id
    const anon = localStorage.getItem("ceyo_anon_id");
    expect(anon).toBeTruthy();
    identify(USER);
    identify(USER); // no second merge
    await vi.advanceTimersByTimeAsync(10_000);
    let merges = sentBatches(fetchFn).flat().filter((e: { event: string }) => e.event === "$identify");
    expect(merges).toHaveLength(1);
    expect(merges[0].properties.$anon_distinct_id).toBe(anon);
    expect(merges[0].properties.distinct_id).toBe(USER);
    identify(null);
    identify(USER2);
    await vi.advanceTimersByTimeAsync(10_000);
    merges = sentBatches(fetchFn).flat().filter((e: { event: string }) => e.event === "$identify");
    expect(merges).toHaveLength(2);
    expect(merges[1].properties.$anon_distinct_id).not.toBe(anon);
  });

  it("consent withdrawal drops the queue and stored identifiers", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    const { track, trackOnce, initObservability } = await loadClient();
    initObservability();
    trackOnce("signup_completed", USER);
    expect(localStorage.getItem("ceyo_anon_id")).toBeTruthy();
    localStorage.setItem("ceyo_analytics_consent", "denied");
    window.dispatchEvent(new Event("megsy:cookies-rejected"));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).not.toHaveBeenCalled();
    expect(localStorage.getItem("ceyo_anon_id")).toBeNull();
    expect(localStorage.getItem(`ceyo_obs_once_signup_completed:${USER}`)).toBeNull();
  });

  it("GA4 canonical events: sign_up/begin_checkout/purchase/appsumo_redeem, purchase once per transaction", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    sessionStorage.clear();
    delete (window as unknown as { dataLayer?: unknown }).dataLayer;
    const { track, trackOnce } = await loadClient();
    trackOnce("signup_completed", USER);
    track("checkout_started", { tier: "plus", plan: "plus", amount: 350, currency: "egp" });
    track("payment_completed", { tier: "plus", plan: "plus", amount: 350, currency: "egp", payment_id: "order-9" }, "payment:order-9");
    // Same transaction again (second sheet/recovery): must not double-fire.
    track("payment_completed", { tier: "plus", plan: "plus", amount: 350, currency: "EGP", payment_id: "order-9" }, "payment:order-9");
    trackOnce("appsumo_redeem", "plus:2027-01-01", { plan: "plus" });
    // dataLayer was created by track() even though GTM had not loaded yet,
    // so the events queue for GTM instead of being lost.
    const dl = (window as unknown as { dataLayer: Record<string, unknown>[] }).dataLayer;
    const byEvent = (name: string) => dl.filter((e) => e.event === name);
    expect(byEvent("sign_up")).toHaveLength(1);
    expect(byEvent("ceyo_signup_completed")).toHaveLength(1);
    expect(byEvent("begin_checkout")).toEqual([
      expect.objectContaining({ value: 350, currency: "EGP", items: [{ item_id: "plus", item_name: "Ceyo plus" }] }),
    ]);
    expect(byEvent("purchase")).toEqual([
      expect.objectContaining({ transaction_id: "order-9", value: 350, currency: "EGP", items: [{ item_id: "plus", item_name: "Ceyo plus" }] }),
    ]);
    expect(byEvent("appsumo_redeem")).toHaveLength(1);
  });

  it("sign_up reaches dataLayer even with no Mixpanel token", async () => {
    vi.stubEnv("VITE_MIXPANEL_TOKEN", "");
    localStorage.setItem("ceyo_analytics_consent", "granted");
    delete (window as unknown as { dataLayer?: unknown }).dataLayer;
    const { trackOnce } = await loadClient();
    trackOnce("signup_completed", USER2);
    const dl = (window as unknown as { dataLayer: Record<string, unknown>[] }).dataLayer;
    expect(dl.filter((e) => e.event === "sign_up")).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
