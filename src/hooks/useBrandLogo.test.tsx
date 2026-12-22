import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useBrandLogo, megsyIcon } from "./useBrandLogo";

describe("useBrandLogo", () => {
  it("returns the Ceyo brand icon URL", () => {
    const { result } = renderHook(() => useBrandLogo());
    expect(typeof result.current).toBe("string");
    expect(result.current.length).toBeGreaterThan(0);
    expect(result.current).toContain("ceyo-icon-official");
  });

  it("exports the same URL as megsyIcon", () => {
    const { result } = renderHook(() => useBrandLogo());
    expect(result.current).toBe(megsyIcon);
  });

  it("returns the same value on every render", () => {
    const { result, rerender } = renderHook(() => useBrandLogo());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });
});
