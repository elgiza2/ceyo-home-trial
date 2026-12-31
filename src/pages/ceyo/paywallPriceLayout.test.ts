import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const settings = readFileSync(join(process.cwd(), "src/pages/ceyo/CeyoSettings.tsx"), "utf8");
const css = readFileSync(join(process.cwd(), "src/styles/plans-paywall.css"), "utf8");

describe("paywall price layout", () => {
  it("stacks the struck price above the charged price instead of one crushed row", () => {
    expect(settings).toContain('className="paywall-price paywall-price-stacked"');
    expect(settings).toContain('className="paywall-price-was"');
    expect(settings).toContain('className="paywall-price-main"');
    expect(settings).toContain('className="paywall-price-per"');
    expect(css).toContain(".ceyo-paywall .paywall-price-stacked{flex-direction:column");
    expect(css).toContain(".ceyo-paywall .paywall-price-per{white-space:nowrap}");
  });

  it("headlines the offer monthly price whether or not the gift switch is on", () => {
    expect(settings).toContain(": localPrices.monthly);");
    expect(settings).not.toContain("xmas ? localPrices.monthly");
    expect(settings).not.toContain("(localPrices.fullMonthly ?? localPrices.monthly)");
  });

  it("keeps the usage pill in flow and the discount badge readable", () => {
    expect(css).toContain(".ceyo-paywall .paywall-card-head .paywall-usage{flex:none");
    expect(css).toContain(".ceyo-paywall .paywall-discount{");
    expect(css).toContain("background:var(--pw-on-tier);color:var(--pw-tier)");
  });
});
