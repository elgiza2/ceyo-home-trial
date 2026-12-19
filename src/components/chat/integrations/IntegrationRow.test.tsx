import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { IntegrationLogo, logoSources, resolvedLogoSource } from "./IntegrationRow";
import type { Integration } from "@/lib/integrationsData";

const item = { id: "gmail", app: "gmail", name: "Gmail", description: "", category: "Mail", type: "oauth", domain: "gmail.com" } as Integration;

describe("IntegrationLogo performance", () => {
  it("official domain icon first, composio placeholder last", () => {
    const withLogo = { ...item, logoUrl: "https://logos.composio.dev/api/gmail" } as Integration;
    expect(logoSources(withLogo)[0]).toContain("sz=128");
    expect(logoSources(withLogo).at(-1)).toContain("favicon.ico");
    expect(logoSources(withLogo).indexOf("https://logos.composio.dev/api/gmail")).toBeGreaterThan(1);
    expect(logoSources(item).join(" ")).toContain("sz=128");
    expect(logoSources(item).join(" ")).not.toContain("sz=64");
  });
  it("lazy loads by default with placeholder and dimensions", () => {
    const { container } = render(<IntegrationLogo item={item} size={42} />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("42");
    expect(container.querySelector("[data-icon-placeholder]")).toBeTruthy();
  });
  it("priority icons load eager/high", () => {
    const { container } = render(<IntegrationLogo item={item} priority />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")?.toLowerCase()).toBe("high");
  });
  it("resolves a source for prefetch", () => {
    expect(resolvedLogoSource(item)).toBeTruthy();
  });
});
