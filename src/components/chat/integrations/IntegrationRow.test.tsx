import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { IntegrationLogo, logoSources, resolvedLogoSource } from "./IntegrationRow";
import type { Integration } from "@/lib/integrationsData";

const item = { id: "gmail", app: "gmail", name: "Gmail", description: "", category: "Mail", type: "oauth", domain: "gmail.com" } as Integration;

describe("IntegrationLogo performance", () => {
  it("uses small CDN favicon size", () => {
    expect(logoSources(item).join(" ")).toContain("sz=64");
    expect(logoSources(item).join(" ")).not.toContain("sz=128");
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
