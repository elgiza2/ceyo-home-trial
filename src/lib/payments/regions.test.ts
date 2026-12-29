import { describe, expect, it } from "vitest";
import { DODO_ENABLED, methodsFor, providerFor } from "./regions";

describe("web payment regions", () => {
  it("Egypt uses Kashier with card and Vodafone Cash only", () => {
    expect(providerFor("EG")).toBe("kashier");
    expect(methodsFor("EG")).toEqual(["Vodafone Cash", "Card"]);
  });
  it("Arab world pays Kashier, rest of world pays Dodo with local methods first", () => {
    expect(DODO_ENABLED).toBe(true);
    expect(providerFor("SA")).toBe("kashier");
    expect(providerFor("AE")).toBe("kashier");
    expect(methodsFor("SA")).toEqual(["Card"]);
    expect(providerFor("US")).toBe("dodo");
    expect(methodsFor("US")).toEqual(["Cash App Pay", "Klarna", "Afterpay", "Apple Pay", "Google Pay", "Card"]);
    expect(providerFor("IN")).toBe("dodo");
    expect(methodsFor("IN")).toEqual(["UPI", "RuPay", "Apple Pay", "Card"]);
  });
});
