import { describe, expect, it } from "vitest";
import { platformCountry } from "./platformCountry";

const req = (url: string, headers: Record<string, string> = {}) => new Request(url, { headers });

describe("platformCountry", () => {
  it("reads cf-ipcountry on the Cloudflare zone", () => {
    expect(platformCountry(req("https://web.ceyo.si/api/billing", { "cf-ipcountry": "EG" }))).toBe("EG");
  });

  it("ignores a spoofed cf-ipcountry on a direct deployment-alias hit", () => {
    expect(platformCountry(req("https://ceyo.vercel.app/api/billing", { "cf-ipcountry": "EG" }))).toBeNull();
  });

  it("trusts cf-ipcountry on the alias when the worker forwarded a production host", () => {
    expect(platformCountry(req("https://ceyo.vercel.app/api/billing", {
      "x-forwarded-host": "web.ceyo.si",
      "cf-ipcountry": "EG",
    }))).toBe("EG");
  });

  it("falls back to x-vercel-ip-country", () => {
    expect(platformCountry(req("https://ceyo.vercel.app/api/billing", { "x-vercel-ip-country": "SA" }))).toBe("SA");
  });

  it("rejects XX and junk", () => {
    expect(platformCountry(req("https://web.ceyo.si/", { "cf-ipcountry": "XX" }))).toBeNull();
    expect(platformCountry(req("https://web.ceyo.si/", { "cf-ipcountry": "EGYPT" }))).toBeNull();
  });
});
