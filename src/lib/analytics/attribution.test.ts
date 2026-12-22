import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  ATTRIBUTION_STORAGE_KEY,
  attributionCaptureScript,
  attributionEventProps,
  attributionQueryString,
  captureAttribution,
  clearAttribution,
  mergeAttribution,
  parseAttributionParams,
  readAttribution,
  sanitizeAttributionRecord,
} from "./attribution";
import { recordCookieChoice } from "./consent";

const setUrl = (url: string) => window.history.replaceState(null, "", url);

beforeEach(() => {
  localStorage.clear();
  document.cookie = "ceyo_attribution=; Path=/; Max-Age=0";
  setUrl("/");
});

afterEach(() => {
  Object.defineProperty(navigator, "doNotTrack", { value: null, configurable: true });
  setUrl("/");
});

describe("parseAttributionParams", () => {
  it("keeps allowlisted campaign params and drops everything else", () => {
    expect(
      parseAttributionParams(
        "?utm_source=facebook&utm_medium=cpc&utm_campaign=launch_dec&gclid=AbC-123_x&fbclid=IwAR0abc&ttclid=E.C.P&email=a@b.com&ref=xyz&plan=plus",
      ),
    ).toEqual({
      utm_source: "facebook",
      utm_medium: "cpc",
      utm_campaign: "launch_dec",
      gclid: "AbC-123_x",
      fbclid: "IwAR0abc",
      ttclid: "E.C.P",
    });
  });

  it("rejects email-shaped, URL-shaped and over-long values", () => {
    expect(
      parseAttributionParams(
        `?utm_source=${encodeURIComponent("a@b.com")}&utm_medium=${encodeURIComponent("https://evil.example/x")}&utm_campaign=${"x".repeat(201)}`,
      ),
    ).toEqual({});
  });

  it("echoes only sanitized params through app links", () => {
    expect(attributionQueryString("?utm_source=google&gclid=abc&plan=plus&next=/evil")).toBe(
      "utm_source=google&gclid=abc",
    );
    expect(attributionQueryString("?plan=plus")).toBe("");
  });
});

describe("mergeAttribution", () => {
  it("first-touch is immutable, last-touch follows campaign landings only", () => {
    const first = mergeAttribution(null, { utm_source: "facebook" }, "/pricing", new Date("2026-12-22T10:00:00Z"));
    expect(first?.first.utm_source).toBe("facebook");
    expect(first?.last.utm_source).toBe("facebook");

    const organic = mergeAttribution(first, {}, "/", new Date("2026-12-23T10:00:00Z"));
    expect(organic).toBe(first);

    const second = mergeAttribution(
      first,
      { utm_source: "google", gclid: "g1" },
      "/",
      new Date("2026-12-24T10:00:00Z"),
    );
    expect(second?.first.utm_source).toBe("facebook");
    expect(second?.last.utm_source).toBe("google");
    expect(second?.last.gclid).toBe("g1");
  });
});

describe("captureAttribution consent gate", () => {
  it("stores nothing before consent, captures after accept from the same URL", () => {
    setUrl("/welcome?utm_source=facebook&fbclid=fb1&plan=plus");
    expect(captureAttribution()).toBeNull();
    expect(localStorage.getItem(ATTRIBUTION_STORAGE_KEY)).toBeNull();
    expect(readAttribution()).toBeNull();

    recordCookieChoice(true);
    const record = captureAttribution();
    expect(record?.first.utm_source).toBe("facebook");
    expect(record?.first.fbclid).toBe("fb1");
    expect(record?.first.landing_path).toBe("/welcome");
    expect(localStorage.getItem(ATTRIBUTION_STORAGE_KEY)).toContain("facebook");
  });

  it("Do-Not-Track wins over a stored acceptance", () => {
    recordCookieChoice(true);
    Object.defineProperty(navigator, "doNotTrack", { value: "1", configurable: true });
    setUrl("/?utm_source=google&gclid=g1");
    expect(captureAttribution()).toBeNull();
    expect(localStorage.getItem(ATTRIBUTION_STORAGE_KEY)).toBeNull();
    expect(attributionEventProps()).toEqual({});
  });

  it("event props flatten first/last touch and clear on withdrawal", () => {
    recordCookieChoice(true);
    setUrl("/pricing?utm_source=facebook&utm_campaign=launch");
    captureAttribution();
    setUrl("/?utm_source=google&gclid=g9");
    captureAttribution();
    expect(attributionEventProps()).toMatchObject({
      ft_utm_source: "facebook",
      ft_utm_campaign: "launch",
      lt_utm_source: "google",
      lt_gclid: "g9",
      ft_landing_path: "/pricing",
    });
    clearAttribution();
    expect(readAttribution()).toBeNull();
  });
});

describe("sanitizeAttributionRecord", () => {
  it("drops junk fields from an untrusted record", () => {
    const record = sanitizeAttributionRecord({
      first: { utm_source: "facebook", email: "a@b.com", at: "2026-12-22T00:00:00Z", landing_path: "/pricing?utm_source=x" },
      last: { utm_source: "bad value!", at: "2026-12-22T00:00:00Z", landing_path: "/" },
    });
    expect(record?.first).toEqual({
      utm_source: "facebook",
      at: "2026-12-22T00:00:00Z",
      landing_path: "/pricing",
    });
    expect(record?.last.utm_source).toBe("facebook");
    expect(sanitizeAttributionRecord(null)).toBeNull();
    expect(sanitizeAttributionRecord({ first: { at: "x", landing_path: "/" } })).toBeNull();
  });
});

describe("attributionCaptureScript (SSR landing)", () => {
  it("is consent- and DNT-gated and shares storage key/cookie with the app", () => {
    const script = attributionCaptureScript();
    expect(script).toContain('navigator.doNotTrack==="1"');
    expect(script).toContain("megsy_cookies_accepted");
    expect(script).toContain(ATTRIBUTION_STORAGE_KEY);
    expect(script).toContain("ceyo_attribution=");
    expect(script).toContain("Domain=.ceyo.si");
    for (const key of ["utm_source", "utm_campaign", "gclid", "fbclid", "ttclid"]) {
      expect(script).toContain(key);
    }
  });
});
