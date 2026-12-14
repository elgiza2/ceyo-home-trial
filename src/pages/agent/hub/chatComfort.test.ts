import { describe, expect, it, beforeEach } from "vitest";
import { isMultiline, isNearBottom, loadDraft, loadScroll, nextPinned, saveDraft, saveScroll, shouldSendOnEnter } from "./chatComfort";

describe("chat comfort", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it("keeps a draft per chat and clears it when empty", () => {
    saveDraft("bot:1", "مسودة");
    saveDraft("bot:2", "other");
    expect(loadDraft("bot:1")).toBe("مسودة");
    expect(loadDraft("bot:2")).toBe("other");
    saveDraft("bot:1", "");
    expect(loadDraft("bot:1")).toBe("");
    expect(loadDraft(undefined)).toBe("");
  });

  it("restores scroll position and pinned state per chat", () => {
    saveScroll("s1", { top: 420, pinned: false });
    saveScroll("s2", { top: 9999, pinned: true });
    expect(loadScroll("s1")).toEqual({ top: 420, pinned: false });
    expect(loadScroll("s2")).toEqual({ top: 9999, pinned: true });
    expect(loadScroll("missing")).toBeNull();
  });

  it("only auto-follows near the bottom", () => {
    expect(isNearBottom(1000, 850, 200)).toBe(true);
    expect(isNearBottom(1000, 400, 200)).toBe(false);
  });

  it("scrolling up releases auto-follow even near the bottom", () => {
    // 100px from the bottom (inside the old 120 slack) but moving up.
    expect(nextPinned({ prevTop: 800, top: 750, scrollHeight: 1050, clientHeight: 200, wasPinned: true })).toBe(false);
    // Moving down into the slack re-pins; landing on the bottom always pins.
    expect(nextPinned({ prevTop: 700, top: 750, scrollHeight: 1050, clientHeight: 200, wasPinned: false })).toBe(true);
    expect(nextPinned({ prevTop: 750, top: 850, scrollHeight: 1050, clientHeight: 200, wasPinned: false })).toBe(true);
    // No movement keeps the previous state instead of re-gluing a reader.
    expect(nextPinned({ prevTop: 750, top: 750, scrollHeight: 1050, clientHeight: 200, wasPinned: false })).toBe(false);
  });

  it("Enter sends only with a fine pointer", () => {
    expect(shouldSendOnEnter(true)).toBe(true);
    expect(shouldSendOnEnter(false)).toBe(false);
  });

  it("detects multi-line composer height", () => {
    expect(isMultiline(40)).toBe(false);
    expect(isMultiline(64)).toBe(true);
  });
});
