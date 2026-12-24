import { describe, expect, it } from "vitest";
import {
  countryFromTimeZone,
  DODO_ENABLED,
  DODO_PRODUCTS,
  methodsFor,
  providerFor,
} from "./regions";
import { convertDisplayPrice, currencyForCountry, formatLocalPrice } from "./localPrices";

describe("providerFor / DODO_ENABLED", () => {
  it("Dodo is paused: everyone pays through Kashier", () => {
    expect(DODO_ENABLED).toBe(false);
  });
  it.each(["EG", "eg", "Eg", "US", "GB", "IN", "SA", "DE", "BR", "", "XX"])(
    "providerFor(%s) = kashier while Dodo is paused",
    (country) => {
      expect(providerFor(country as string)).toBe("kashier");
    },
  );
});

describe("methodsFor", () => {
  it("Egypt sees Card + Vodafone Cash", () => {
    expect(methodsFor("EG")).toEqual(["Card", "Vodafone Cash"]);
  });
  it.each(["US", "GB", "IN", "DE", "BR", "SA"])(
    "methodsFor(%s) = Card only while Dodo is paused (Vodafone Cash is Egypt-only)",
    (country) => {
      expect(methodsFor(country as string)).toEqual(["Card"]);
    },
  );
  it("methodsFor(eg) = Card + Vodafone Cash (case-insensitive Egypt)", () => {
    expect(methodsFor("eg")).toEqual(["Card", "Vodafone Cash"]);
  });
});

describe("DODO_PRODUCTS", () => {
  it.each([
    ["plus_monthly", "pdt_0NrRdUFg3DCVXcFIwxtZ8"],
    ["plus_yearly", "pdt_0NrRdUKXUpNmAzmIh6e94"],
    ["pro_monthly", "pdt_0NrRdUOtBHojMrEPiQs3D"],
    ["ultra_monthly", "pdt_0NrRdUSlRFO4r1gHi28Fn"],
  ])("DODO_PRODUCTS[%s] = %s", (key, expected) => {
    expect(DODO_PRODUCTS[key as keyof typeof DODO_PRODUCTS]).toBe(expected);
  });
  it("has no pro_yearly or ultra_yearly product", () => {
    expect(DODO_PRODUCTS.pro_yearly).toBeUndefined();
    expect(DODO_PRODUCTS.ultra_yearly).toBeUndefined();
  });
  it("every product id starts with pdt_", () => {
    for (const id of Object.values(DODO_PRODUCTS)) expect(id).toMatch(/^pdt_/);
  });
});

describe("countryFromTimeZone", () => {
  it.each([
    ["Africa/Cairo", "EG"],
    ["Asia/Kolkata", "IN"],
    ["Asia/Calcutta", "IN"],
    ["America/Sao_Paulo", "BR"],
    ["Europe/Amsterdam", "NL"],
    ["Europe/London", "GB"],
    ["Asia/Riyadh", "SA"],
    ["Asia/Dubai", "AE"],
    ["America/New_York", "US"],
    ["Europe/Paris", "FR"],
    ["Asia/Tokyo", "JP"],
  ])("countryFromTimeZone(%s) = %s", (tz, expected) => {
    expect(countryFromTimeZone(tz as string)).toBe(expected);
  });
  it.each(["", "UTC", "africa/cairo", "Africa/Cairo "] )(
    "countryFromTimeZone(%s) = null (unknown)",
    (tz) => {
      expect(countryFromTimeZone(tz as string)).toBeNull();
    },
  );
});

describe("currencyForCountry", () => {
  it.each([
    ["EG", "EGP"],
    ["eg", "EGP"],
    ["SA", "SAR"],
    ["AE", "AED"],
    ["US", "USD"],
    ["us", "USD"],
    ["GB", "GBP"],
    ["IN", "INR"],
    ["JP", "JPY"],
    ["KR", "KRW"],
    ["BR", "BRL"],
    ["TR", "TRY"],
    ["NG", "NGN"],
    ["KE", "KES"],
  ])("currencyForCountry(%s) = %s", (country, expected) => {
    expect(currencyForCountry(country as string)).toBe(expected);
  });
  it.each(["DE", "FR", "IT", "ES", "IE", "FI", "LU", "GR", "SK", "SI", "EE", "LV", "LT", "MT", "CY", "AT", "BE", "PT", "NL", "HR"])(
    "currencyForCountry(%s) = EUR (eurozone)",
    (country) => {
      expect(currencyForCountry(country as string)).toBe("EUR");
    },
  );
  it.each(["XX", "", "ZZ", "UK"])("currencyForCountry(%s) falls back to USD", (country) => {
    expect(currencyForCountry(country as string)).toBe("USD");
  });
  it("Bulgaria maps to EUR", () => {
    expect(currencyForCountry("BG")).toBe("EUR");
  });
});

describe("convertDisplayPrice", () => {
  it.each([
    [20, "USD", {}, 20],
    [20, "EGP", { EGP: 50 }, 1000],
    [60, "EGP", { EGP: 48.5 }, 2910],
    [20, "JPY", { JPY: 150 }, 3000],
    [20, "EUR", { EUR: 0.92 }, 18.4],
    [19.99, "EUR", { EUR: 0.92 }, 18.39],
    [120, "INR", { INR: 83.5 }, 10020],
    [0, "EGP", { EGP: 50 }, 0],
    [1, "KWD", { KWD: 0.31 }, 0.31],
    [100, "SAR", { SAR: 3.75 }, 375],
  ])("convertDisplayPrice(%s, %s, %s) = %s", (amount, currency, rates, expected) => {
    expect(
      convertDisplayPrice(amount as number, currency as string, rates as Record<string, number>),
    ).toBe(expected);
  });

  it("USD ignores the rates table entirely", () => {
    expect(convertDisplayPrice(20, "USD", { USD: 999 })).toBe(20);
  });

  it.each([
    [NaN, "EGP", { EGP: 50 }],
    [20, "EGP", {}],
    [20, "EGP", { EGP: 0 }],
    [20, "EGP", { EGP: -5 }],
    [20, "EGP", { EGP: NaN }],
    [20, "EGP", { EGP: Infinity }],
    [Infinity, "USD", {}],
  ])("convertDisplayPrice(%s, %s, %s) throws 'Local price is unavailable'", (amount, currency, rates) => {
    expect(() =>
      convertDisplayPrice(amount as number, currency as string, rates as Record<string, number>),
    ).toThrow("Local price is unavailable");
  });
});

describe("formatLocalPrice", () => {
  it("formats USD with a dollar sign and cents", () => {
    expect(formatLocalPrice(20, "USD", "en-US")).toBe("$20.00");
    expect(formatLocalPrice(19.5, "USD", "en-US")).toBe("$19.50");
  });
  it("formats EGP with no fraction digits", () => {
    const out = formatLocalPrice(1000, "EGP", "en-US");
    expect(out).toContain("1,000");
    expect(out).not.toContain(".00");
  });
  it("formats EUR for a German locale", () => {
    expect(formatLocalPrice(20, "EUR", "de-DE")).toContain("20");
  });
  it("formats JPY with no decimals", () => {
    expect(formatLocalPrice(3000, "JPY", "en-US")).toContain("3,000");
  });
  it("formats zero", () => {
    expect(formatLocalPrice(0, "USD", "en-US")).toBe("$0.00");
  });
});
