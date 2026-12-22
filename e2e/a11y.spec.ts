import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** Accessibility gate: axe serious/critical = fail, plus keyboard focus
 *  visibility which axe cannot judge. @axe-core/playwright is a pinned
 *  devDependency (22 Dec 2026) — imported directly so a missing install
 *  fails loudly instead of silently skipping the gate. */
test("home + pricing + auth: no serious/critical axe violations", async ({
  page,
}) => {
  // Collect every path before asserting, with the offending node, so one
  // run reports the full fix list instead of stopping at the first page.
  const bad: string[] = [];
  for (const path of ["/", "/pricing", "/auth"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const { violations } = await new AxeBuilder({ page }).analyze();
    for (const v of violations.filter(
      (x) => x.impact === "serious" || x.impact === "critical",
    )) {
      for (const node of v.nodes)
        bad.push(
          `${path}: ${v.id} (${v.impact}) at ${node.target.join(" ")} :: ${node.html.slice(0, 160)}`,
        );
    }
  }
  expect(bad).toEqual([]);
});

test("keyboard focus is visible on interactive elements", async ({ page }) => {
  await page.goto("/pricing", { waitUntil: "domcontentloaded" });
  await page.keyboard.press("Tab");
  const outline = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const s = getComputedStyle(el);
    return {
      tag: el.tagName,
      outlineStyle: s.outlineStyle,
      outlineWidth: s.outlineWidth,
      boxShadow: s.boxShadow,
    };
  });
  if (outline) {
    const visible =
      (outline.outlineStyle !== "none" && outline.outlineWidth !== "0px") ||
      outline.boxShadow !== "none";
    expect(visible, `focus indicator on ${outline.tag}`).toBe(true);
  }
});
