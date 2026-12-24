import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** Purchase guard must not be consumed before fbq exists; the event is
 * queued and delivered once the pixel loads (Dec 24, 2026 audit). */
describe("trackMetaEvent guard/queue", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    Object.defineProperty(navigator, "doNotTrack", { value: null, configurable: true });
    delete (window as unknown as { fbq?: unknown }).fbq;
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.resetModules();
  });

  async function load() {
    vi.resetModules();
    return import("./metaPixel");
  }

  it("queues Purchase until fbq loads, guard unconsumed meanwhile, fires once", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    const { trackMetaEvent } = await load();
    trackMetaEvent("Purchase", { eventId: "order-1", value: 350, currency: "egp" });
    // Guard not consumed before delivery.
    expect(sessionStorage.getItem("megsy_fbq_Purchase:order-1")).toBeNull();
    const fbq = vi.fn();
    (window as unknown as { fbq?: unknown }).fbq = fbq;
    await vi.advanceTimersByTimeAsync(600);
    expect(fbq).toHaveBeenCalledTimes(1);
    expect(fbq).toHaveBeenCalledWith("track", "Purchase", { value: 350, currency: "EGP" }, { eventID: "order-1" });
    expect(sessionStorage.getItem("megsy_fbq_Purchase:order-1")).toBe("1");
    // Same transaction again: deduped.
    trackMetaEvent("Purchase", { eventId: "order-1", value: 350, currency: "EGP" });
    await vi.advanceTimersByTimeAsync(600);
    expect(fbq).toHaveBeenCalledTimes(1);
  });

  it("does nothing before consent and does not queue", async () => {
    const { trackMetaEvent } = await load();
    const fbq = vi.fn();
    (window as unknown as { fbq?: unknown }).fbq = fbq;
    trackMetaEvent("Purchase", { eventId: "order-2", value: 1, currency: "USD" });
    await vi.advanceTimersByTimeAsync(2000);
    expect(fbq).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("megsy_fbq_Purchase:order-2")).toBeNull();
  });

  it("drops a queued event if consent is withdrawn before fbq loads", async () => {
    localStorage.setItem("ceyo_analytics_consent", "granted");
    const { trackMetaEvent } = await load();
    trackMetaEvent("Purchase", { eventId: "order-3", value: 1, currency: "USD" });
    localStorage.setItem("ceyo_analytics_consent", "denied");
    const fbq = vi.fn();
    (window as unknown as { fbq?: unknown }).fbq = fbq;
    await vi.advanceTimersByTimeAsync(2000);
    expect(fbq).not.toHaveBeenCalled();
  });
});
