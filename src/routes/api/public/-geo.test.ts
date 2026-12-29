import { describe, expect, it } from "vitest";
import { get } from "../testHelpers";
import { Route } from "./geo";

describe("GET /api/public/geo", () => {
  it("reads cf-ipcountry even when the origin URL is the Vercel alias", async () => {
    const res = await get(Route, "https://ceyo.vercel.app/api/public/geo", {
      "cf-ipcountry": "eg",
      "x-vercel-ip-country": "US",
    });
    expect(await res.json()).toEqual({ country: "EG" });
  });

  it("falls back through the pre-#58 country headers", async () => {
    const res = await get(Route, "https://web.ceyo.si/api/public/geo", {
      "x-country-code": "EG",
    });
    expect(await res.json()).toEqual({ country: "EG" });
  });
});
