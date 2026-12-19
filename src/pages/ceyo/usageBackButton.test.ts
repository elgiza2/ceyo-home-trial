import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const settings = readFileSync(join(process.cwd(), "src/pages/ceyo/CeyoSettings.tsx"), "utf8");
const usageCss = readFileSync(join(process.cwd(), "src/styles/usage-page.css"), "utf8");

describe("usage page back button", () => {
  it("uses the shared settings Shell like every other settings page", () => {
    const usage = settings.slice(settings.indexOf("function Usage("), settings.indexOf("function fmtBytes"));
    expect(usage).toContain("<Shell title={title} back={() => backToPrevious(");
    expect(usage).not.toContain("zu-back");
    expect(usage).not.toContain("zu-title");
  });

  it("has no custom back-button styling left", () => {
    expect(usageCss).not.toContain(".zu-back");
    expect(usageCss).not.toContain(".zu-title");
  });
});
