import { test, expect } from "@playwright/test";

/** Accessibility gate: axe serious/critical = fail (when @axe-core/playwright
 *  is installed, as in CI), plus keyboard focus visibility which axe cannot
 *  judge. */
test("home + pricing + auth: no serious/critical axe violations", async ({
  page,
}) => {
  let AxeBuilder: typeof import("@axe-core/playwright").default;
  try {
    AxeBuilder = (await import("@axe-core/playwright")).default;
  } catch {
    test.skip(true, "@axe-core/playwright not installed (CI installs it)");
    return;
  }
  for (const path of ["/", "/pricing", "/auth"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    const { violations } = await new AxeBuilder({ page }).analyze();
    const bad = violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(bad.map((v) => `${path}: ${v.id} (${v.impact})`)).toEqual([]);
  }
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
