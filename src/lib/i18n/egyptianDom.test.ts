import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { startEgyptianDom, stopEgyptianDom } from "./egyptianDom";

// Settings-navigation lag fix: translation must stay correct when it runs
// purely incrementally (added nodes / text / attributes), with no
// full-document re-pass on navigation.
describe("egyptianDom incremental translation", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
  });
  afterEach(() => {
    stopEgyptianDom();
  });

  const settle = async () => {
    // MutationObserver delivery + the idle/timeout-scheduled flush.
    await new Promise((r) => setTimeout(r, 180));
  };

  it("translates a newly added settings subtree without a full re-pass", async () => {
    startEgyptianDom();
    const page = document.createElement("div");
    page.innerHTML = "<button>Settings</button><button>Appearance</button>";
    document.body.appendChild(page);
    await settle();
    expect(page.textContent).toContain("الإعدادات");
    expect(page.textContent).toContain("الشكل");
  });

  it("translates an aria-label updated in place", async () => {
    document.body.innerHTML = '<button aria-label="Settings">x</button>';
    startEgyptianDom();
    const button = document.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("الإعدادات");
    button.setAttribute("aria-label", "Appearance");
    await settle();
    expect(button.getAttribute("aria-label")).toBe("الشكل");
  });

  it("translates text changed in place", async () => {
    document.body.innerHTML = "<button>Settings</button>";
    startEgyptianDom();
    const button = document.querySelector("button")!;
    expect(button.textContent).toBe("الإعدادات");
    button.firstChild!.nodeValue = "Appearance";
    await settle();
    expect(button.textContent).toBe("الشكل");
  });
});
