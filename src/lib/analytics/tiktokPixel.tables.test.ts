import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** tiktokPixel: pixel loader, CompletePayment and funnel events. */

const supabaseState = vi.hoisted(() => ({
  user: { id: "user-1", email: "user@example.com", phone: "+201012345678", user_metadata: {} } as any,
  invokeCalls: [] as Array<{ name: string; body: unknown }>,
  invokeResult: { data: { ok: true }, error: null } as { data: unknown; error: unknown },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: supabaseState.user } }) },
    functions: {
      invoke: async (name: string, opts: { body: unknown }) => {
        supabaseState.invokeCalls.push({ name, body: opts.body });
        return supabaseState.invokeResult;
      },
    },
  },
}));

import {
  loadTikTokPixel,
  trackTikTokCompletePayment,
  trackTikTokFunnelEvent,
} from "./tiktokPixel";

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  supabaseState.invokeCalls = [];
  supabaseState.invokeResult = { data: { ok: true }, error: null };
  supabaseState.user = { id: "user-1", email: "user@example.com", phone: "+201012345678", user_metadata: {} };
  window.sessionStorage.clear();
  window.localStorage.clear();
  // The pixel is opt-in only: grant cookie consent for the loader tests.
  window.localStorage.setItem("megsy_cookies_accepted", "true");
  window.localStorage.setItem("ceyo_analytics_consent", "granted");
  // @ts-expect-error reset the pixel between tests
  delete window.ttq;
  // @ts-expect-error reset the pixel between tests
  delete window.TiktokAnalyticsObject;
  document.querySelectorAll("script").forEach((s) => s.remove());
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe("loadTikTokPixel", () => {
  it("does not load before cookie consent", () => {
    window.localStorage.clear();
    loadTikTokPixel();
    expect(window.ttq).toBeUndefined();
    expect(document.querySelectorAll("script")).toHaveLength(0);
  });
  it("does not load after cookie rejection", () => {
    window.localStorage.setItem("megsy_cookies_accepted", "false");
    window.localStorage.setItem("ceyo_analytics_consent", "denied");
    loadTikTokPixel();
    expect(window.ttq).toBeUndefined();
    expect(document.querySelectorAll("script")).toHaveLength(0);
  });
  it("installs the queue, sets the analytics object, and appends the script", () => {
    loadTikTokPixel();
    expect(window.TiktokAnalyticsObject).toBe("ttq");
    expect(window.ttq).toBeDefined();
    expect(window.ttq!.methods).toContain("page");
    expect(window.ttq!.methods).toContain("track");
    expect(window.ttq!.methods).toHaveLength(16);
    const script = document.querySelector("script");
    expect(script).not.toBeNull();
    expect(script!.src).toBe(
      "https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=DAKS6DRC77UES9754TBG&lib=ttq",
    );
    expect(script!.async).toBe(true);
    expect(script!.type).toBe("text/javascript");
  });
  it("is idempotent once the pixel is loaded", () => {
    loadTikTokPixel();
    loadTikTokPixel();
    expect(document.querySelectorAll("script")).toHaveLength(1);
  });
  it("does nothing when ttq.load already exists", () => {
    (window as any).ttq = { load: vi.fn() };
    loadTikTokPixel();
    expect(document.querySelectorAll("script")).toHaveLength(0);
    expect((window as any).ttq.load).not.toHaveBeenCalled();
  });
  it("setAndDefer queues method calls until the script loads", () => {
    loadTikTokPixel();
    const track = vi.fn();
    (window.ttq as any).track = track;
    window.ttq!.page?.();
    // One "page" entry comes from loadTikTokPixel itself, one from this call.
    expect(window.ttq).toHaveLength(2);
    expect(window.ttq![0]).toEqual(["page"]);
    expect(window.ttq![1]).toEqual(["page"]);
  });
  it("instance() returns a per-pixel queue with deferred methods", () => {
    loadTikTokPixel();
    const inst = window.ttq!.instance!("DAKS6DRC77UES9754TBG");
    inst.track!("CompletePayment", { value: 1 });
    expect(inst).toHaveLength(1);
    // Deferred calls record the method name first, then the arguments.
    expect(inst[0]).toEqual(["track", "CompletePayment", { value: 1 }]);
    expect(window.ttq!.instance!("DAKS6DRC77UES9754TBG")).toBe(inst);
  });
});

describe("trackTikTokCompletePayment", () => {
  it("fires the pixel event with the payment properties", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokCompletePayment({ paymentId: "pay-1", value: 29, currency: "usd", productName: "Plus" });
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(
      "CompletePayment",
      {
        content_type: "product",
        content_id: "pay-1",
        quantity: 1,
        content_name: "Plus",
        value: 29,
        currency: "USD",
      },
      { event_id: "pay-1" },
    );
    expect(window.sessionStorage.getItem("megsy_tiktok_pixel_purchase:pay-1")).toBe("1");
  });
  it("does not fire the pixel twice for the same payment", async () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokCompletePayment({ paymentId: "pay-2", value: 19 });
    // Let the first server copy confirm before the second call, so the
    // localStorage guard is set by then.
    await flush();
    trackTikTokCompletePayment({ paymentId: "pay-2", value: 19 });
    expect(track).toHaveBeenCalledTimes(1);
    await flush();
    // The server copy goes out once (guarded by localStorage).
    expect(supabaseState.invokeCalls).toHaveLength(1);
  });
  it("does nothing without a paymentId", async () => {
    loadTikTokPixel();
    const track = vi.fn();
    (window.ttq as any).track = track;
    trackTikTokCompletePayment({ paymentId: "" });
    expect(track).not.toHaveBeenCalled();
    await flush();
    expect(supabaseState.invokeCalls).toHaveLength(0);
  });
  it("omits undefined optional properties", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokCompletePayment({ paymentId: "pay-3" });
    const props = track.mock.calls[0][1] as Record<string, unknown>;
    expect(props).toEqual({ content_type: "product", content_id: "pay-3", quantity: 1 });
  });
  it("ignores non-finite values and uppercases the currency", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokCompletePayment({ paymentId: "pay-4", value: NaN, currency: "egp" });
    const props = track.mock.calls[0][1] as Record<string, unknown>;
    expect("value" in props).toBe(false);
    expect(props.currency).toBe("EGP");
  });
  it("sends the server copy with the same event id and user data", async () => {
    trackTikTokCompletePayment({ paymentId: "pay-5", value: 49, currency: "usd", productName: "Pro" });
    await flush();
    await flush();
    expect(supabaseState.invokeCalls).toHaveLength(1);
    const call = supabaseState.invokeCalls[0];
    expect(call.name).toBe("tiktok-purchase");
    expect(call.body).toMatchObject({
      eventId: "pay-5",
      value: 49,
      currency: "USD",
      productName: "Pro",
      email: "user@example.com",
      phone: "+201012345678",
      externalId: "user-1",
    });
  });
  it("marks the server copy sent only when the edge function reports ok", async () => {
    supabaseState.invokeResult = { data: { ok: false }, error: null };
    trackTikTokCompletePayment({ paymentId: "pay-6" });
    await flush();
    await flush();
    expect(window.localStorage.getItem("megsy_tiktok_server_purchase:pay-6")).toBeNull();
    supabaseState.invokeResult = { data: { ok: true }, error: null };
    // A new payment id goes through and is marked.
    trackTikTokCompletePayment({ paymentId: "pay-7" });
    await flush();
    await flush();
    expect(window.localStorage.getItem("megsy_tiktok_server_purchase:pay-7")).toBe("1");
  });
  it("skips the server copy when it was already sent", async () => {
    window.localStorage.setItem("megsy_tiktok_server_purchase:pay-8", "1");
    trackTikTokCompletePayment({ paymentId: "pay-8" });
    await flush();
    expect(supabaseState.invokeCalls).toHaveLength(0);
  });
  it("works without a signed-in user", async () => {
    supabaseState.user = null;
    trackTikTokCompletePayment({ paymentId: "pay-9" });
    await flush();
    await flush();
    expect(supabaseState.invokeCalls).toHaveLength(1);
    expect((supabaseState.invokeCalls[0].body as Record<string, unknown>).email).toBeUndefined();
  });
});

describe("trackTikTokFunnelEvent", () => {
  it("fires ViewContent with the given properties and a generated event id", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokFunnelEvent("ViewContent", { eventId: "vc-1", contentId: "plus", contentName: "Plus", value: 20, currency: "usd" });
    expect(track).toHaveBeenCalledWith(
      "ViewContent",
      { content_type: "product", content_id: "plus", content_name: "Plus", value: 20, currency: "USD" },
      { event_id: "vc-1" },
    );
  });
  it("deduplicates the same event id in the same tab", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokFunnelEvent("InitiateCheckout", { eventId: "ic-1" });
    trackTikTokFunnelEvent("InitiateCheckout", { eventId: "ic-1" });
    expect(track).toHaveBeenCalledTimes(1);
  });
  it("fires a new event id for the same event name", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    // Fresh ids: the module-level fired set persists across tests in this file.
    trackTikTokFunnelEvent("InitiateCheckout", { eventId: "ic-10" });
    trackTikTokFunnelEvent("InitiateCheckout", { eventId: "ic-11" });
    expect(track).toHaveBeenCalledTimes(2);
  });
  it("a once event is guarded in localStorage and survives the tab", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokFunnelEvent("CompleteRegistration", { eventId: "reg-1", once: true });
    expect(track).toHaveBeenCalledTimes(1);
    expect(window.localStorage.getItem("megsy_ttq_CompleteRegistration:reg-1")).toBe("1");
    trackTikTokFunnelEvent("CompleteRegistration", { eventId: "reg-1", once: true });
    expect(track).toHaveBeenCalledTimes(1);
  });
  it("a non-once event is guarded in sessionStorage", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokFunnelEvent("ViewContent", { eventId: "vc-9" });
    expect(window.sessionStorage.getItem("megsy_ttq_ViewContent:vc-9")).toBe("1");
    expect(window.localStorage.getItem("megsy_ttq_ViewContent:vc-9")).toBeNull();
  });
  it("CompleteRegistration has NO server copy", async () => {
    trackTikTokFunnelEvent("CompleteRegistration", { eventId: "reg-2" });
    await flush();
    await flush();
    expect(supabaseState.invokeCalls).toHaveLength(0);
  });
  it("ViewContent and InitiateCheckout DO get a server copy with the event name", async () => {
    trackTikTokFunnelEvent("ViewContent", { eventId: "vc-2", contentId: "plus" });
    trackTikTokFunnelEvent("InitiateCheckout", { eventId: "ic-3", value: 29 });
    await flush();
    await flush();
    expect(supabaseState.invokeCalls).toHaveLength(2);
    expect((supabaseState.invokeCalls[0].body as Record<string, unknown>).event).toBe("ViewContent");
    expect((supabaseState.invokeCalls[1].body as Record<string, unknown>).event).toBe("InitiateCheckout");
    expect((supabaseState.invokeCalls[1].body as Record<string, unknown>).value).toBe(29);
  });
  it("generates a stable-looking event id when none is given", () => {
    const track = vi.fn();
    loadTikTokPixel();
    (window.ttq as any).track = track;
    trackTikTokFunnelEvent("ViewContent");
    const eventId = (track.mock.calls[0][2] as { event_id: string }).event_id;
    expect(eventId).toMatch(/^ViewContent-\d+-[a-z0-9]+$/);
  });
});
