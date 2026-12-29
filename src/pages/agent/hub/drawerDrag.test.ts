import { describe, expect, it } from "vitest";
import { clampDrawerP, drawerDragLocked, drawerSnapTarget, drawerWidthPx } from "./drawerDrag";

describe("drawerDrag", () => {
  it("clamps progress to 0..1", () => {
    expect(clampDrawerP(-0.4)).toBe(0);
    expect(clampDrawerP(0.5)).toBe(0.5);
    expect(clampDrawerP(1.7)).toBe(1);
  });

  it("drawer is 78% of the viewport, capped at 340px", () => {
    expect(drawerWidthPx(390)).toBeCloseTo(304.2);
    expect(drawerWidthPx(430)).toBeCloseTo(335.4);
    expect(drawerWidthPx(800)).toBe(340);
  });

  it("velocity wins over position", () => {
    expect(drawerSnapTarget(0.1, 0.6, 0)).toBe(1); // flick right opens
    expect(drawerSnapTarget(0.9, -0.6, 1)).toBe(0); // flick left closes
  });

  it("position snaps with hysteresis from the start side", () => {
    expect(drawerSnapTarget(0.5, 0, 0)).toBe(1); // dragged past 42% opens
    expect(drawerSnapTarget(0.3, 0, 0)).toBe(0); // short drag falls back
    expect(drawerSnapTarget(0.5, 0, 1)).toBe(0); // dragged below 58% closes
    expect(drawerSnapTarget(0.8, 0, 1)).toBe(1); // short close-drag stays open
  });

  it("locks only on clearly horizontal movement", () => {
    expect(drawerDragLocked(20, 4)).toBe(true);
    expect(drawerDragLocked(-20, 4)).toBe(true);
    expect(drawerDragLocked(4, 20)).toBe(false); // vertical scroll wins
    expect(drawerDragLocked(5, 0)).toBe(false); // below threshold
  });
});
