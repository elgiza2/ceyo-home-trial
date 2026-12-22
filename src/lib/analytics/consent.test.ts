import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ANALYTICS_CONSENT_KEY,
  COOKIE_CHOICE_KEY,
  COOKIES_ACCEPTED_EVENT,
  COOKIES_REJECTED_EVENT,
  hasTrackingConsent,
  recordCookieChoice,
  storedCookieChoice,
} from "./consent";

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "doNotTrack", { value: null, configurable: true });
});

describe("storedCookieChoice", () => {
  it("is null before any choice (no consent by default)", () => {
    expect(storedCookieChoice()).toBeNull();
    expect(hasTrackingConsent()).toBe(false);
  });

  it("reads the banner flag", () => {
    localStorage.setItem(COOKIE_CHOICE_KEY, "true");
    expect(storedCookieChoice()).toBe("accepted");
    expect(hasTrackingConsent()).toBe(true);
    localStorage.setItem(COOKIE_CHOICE_KEY, "false");
    expect(storedCookieChoice()).toBe("rejected");
    expect(hasTrackingConsent()).toBe(false);
  });

  it("falls back to the analytics flag", () => {
    localStorage.setItem(ANALYTICS_CONSENT_KEY, "granted");
    expect(storedCookieChoice()).toBe("accepted");
    localStorage.setItem(ANALYTICS_CONSENT_KEY, "denied");
    expect(storedCookieChoice()).toBe("rejected");
  });

  it("Do-Not-Track wins over a stored acceptance", () => {
    localStorage.setItem(COOKIE_CHOICE_KEY, "true");
    Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true });
    expect(hasTrackingConsent()).toBe(false);
  });
});

describe("recordCookieChoice", () => {
  it("accept stores both flags and fires the accepted event", () => {
    const onAccepted = vi.fn();
    window.addEventListener(COOKIES_ACCEPTED_EVENT, onAccepted);
    recordCookieChoice(true);
    window.removeEventListener(COOKIES_ACCEPTED_EVENT, onAccepted);
    expect(localStorage.getItem(COOKIE_CHOICE_KEY)).toBe("true");
    expect(localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBe("granted");
    expect(onAccepted).toHaveBeenCalledTimes(1);
    expect(hasTrackingConsent()).toBe(true);
  });

  it("reject stores both flags and fires the rejected event", () => {
    const onRejected = vi.fn();
    window.addEventListener(COOKIES_REJECTED_EVENT, onRejected);
    recordCookieChoice(false);
    window.removeEventListener(COOKIES_REJECTED_EVENT, onRejected);
    expect(localStorage.getItem(COOKIE_CHOICE_KEY)).toBe("false");
    expect(localStorage.getItem(ANALYTICS_CONSENT_KEY)).toBe("denied");
    expect(onRejected).toHaveBeenCalledTimes(1);
    expect(hasTrackingConsent()).toBe(false);
  });
});
