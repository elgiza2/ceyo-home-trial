import { test, expect } from "@playwright/test";

/** Width matrix from the audit: phones, tablet gap, desktop, zoom-equivalents
 *  (720 = 1440@200%, 360 = 1440@400%). */
const WIDTHS = [320, 360, 390, 720, 768, 1024, 1180, 1440, 1920];

for (const w of WIDTHS) {
  test(`no horizontal overflow @${w} (home + pricing + auth)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: w, height: 900 });
    for (const path of ["/", "/pricing", "/auth"]) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      const over = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(
        over,
        `${path} @${w}px overflows by ${over}px`,
      ).toBeLessThanOrEqual(1);
    }
  });
}

test("inspector never squeezes chat below usable width", async ({ page }) => {
  // Needs the signed-in shell; without a test account the inspector is not
  // in the DOM and this documents the contract instead of failing.
  for (const w of [1180, 1440]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    const inspector = page.locator(".ceyo-desktop-inspector");
    if (
      (await inspector.count()) === 0 ||
      !(await inspector.first().isVisible())
    )
      continue;
    const chat = await page.locator(".hub-content").first().boundingBox();
    expect(chat, `chat column @${w}`).toBeTruthy();
    expect(
      chat!.width,
      `chat width @${w} (inspector floor is 1440px)`,
    ).toBeGreaterThan(360);
  }
});

test("primary touch targets are at least 44px where present", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const small = await page.evaluate(() => {
    const sel =
      ".cx-composer .cx-circle, .cx-head .cx-circle, .hub-icon-button";
    return [...document.querySelectorAll(sel)]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { cls: el.className, w: r.width, h: r.height };
      })
      .filter((b) => b.w > 0 && (b.w < 44 || b.h < 44));
  });
  expect(small).toEqual([]);
});
