import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultBillingRegion, useBillingRegion } from "./billingRegion";

describe("billingRegion", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(Intl, "DateTimeFormat").mockReturnValue({ resolvedOptions: () => ({ timeZone: "Africa/Cairo" }) } as never);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("defaults Cairo timezone visitors to Egypt", () => {
    expect(defaultBillingRegion()).toBe("EG");
  });

  it("does not let a US geo response override the Cairo default", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ json: async () => ({ country: "US" }) }));
    const { result } = renderHook(() => useBillingRegion());
    expect(result.current[0]).toBe("EG");
    await waitFor(() => expect(result.current[0]).toBe("EG"));
    expect(fetch).not.toHaveBeenCalled();
  });
});
