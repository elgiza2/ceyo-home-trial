import { describe, expect, it } from "vitest";
import { liveStepText } from "./HubChat";

describe("liveStepText", () => {
  it("says exactly what is being searched", () => expect(liveStepText("Searched for “cheap flights”", false)).toBe("Searching for “cheap flights”"));
  it("says which site is open, in Arabic", () => expect(liveStepText("فتح amazon.com", true)).toBe("بفتح amazon.com"));
  it("falls back when the label is generic", () => expect(liveStepText("Used something", false)).toBe(""));
});

import { clampStatus } from "./HubChat";
describe("clampStatus", () => {
  it("caps at 3 words and strips ellipsis", () => {
    expect(clampStatus("Opening Vercel to check deployments…")).toBe("Opening Vercel to");
    expect(clampStatus("Scanning deployments...")).toBe("Scanning deployments");
    expect(clampStatus("بفتح موقع كذا دلوقتي")).toBe("بفتح موقع كذا");
  });
});
