import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { IntegrationLogo, logoSources, resolvedLogoSource } from "./IntegrationRow";
import { brandIconFor } from "./brandIcons";
import type { Integration } from "@/lib/integrationsData";

const gmail = { id: "gmail", app: "gmail", name: "Gmail", description: "", category: "Mail", type: "oauth", domain: "gmail.com" } as Integration;
const unknown = { id: "some_new_app", app: "some_new_app", name: "Some New App", description: "", category: "Misc", type: "oauth", domain: "somenewapp.example.com" } as Integration;

describe("IntegrationLogo local brand icons", () => {
  it("popular apps render a bundled glyph with zero remote sources", () => {
    expect(brandIconFor("gmail")).toBeTruthy();
    expect(brandIconFor("whatsapp")).toBeTruthy();
    expect(brandIconFor("notion")).toBeTruthy();
    expect(logoSources(gmail)).toEqual([]);
    expect(resolvedLogoSource(gmail)).toBeUndefined();
    const { container } = render(<IntegrationLogo item={gmail} size={42} />);
    expect(container.querySelector("[data-brand-icon]")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-icon-placeholder]")).toBeNull();
  });
  it("apps without a glyph get exactly one official-domain favicon", () => {
    expect(logoSources(unknown)).toEqual([
      "https://www.google.com/s2/favicons?domain=somenewapp.example.com&sz=128",
    ]);
    const { container } = render(<IntegrationLogo item={unknown} size={42} />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("width")).toBe("42");
    expect(container.querySelector("[data-icon-placeholder]")).toBeTruthy();
  });
  it("priority favicons load eager/high", () => {
    const { container } = render(<IntegrationLogo item={unknown} priority />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("fetchpriority")?.toLowerCase()).toBe("high");
  });
  it("favicon failure falls back to the letter tile, no chain probing", () => {
    render(<IntegrationLogo item={unknown} />);
    fireEvent.error(screen.getByAltText("Some New App"));
    expect(screen.queryByAltText("Some New App")).toBeNull();
    expect(screen.getByText("S")).toBeInTheDocument();
  });
  it("provider logo first, catalogue-domain fallback, junk rejected", () => {
    const withLogo = { ...unknown, logoUrl: "https://cdn.example.com/logo.png" } as Integration;
    expect(logoSources(withLogo)).toEqual([
      "https://cdn.example.com/logo.png",
      "https://www.google.com/s2/favicons?domain=somenewapp.example.com&sz=128",
    ]);
    expect(logoSources({ ...unknown, logoUrl: "not a url" } as Integration)).toEqual([
      "https://www.google.com/s2/favicons?domain=somenewapp.example.com&sz=128",
    ]);
    expect(logoSources({ ...unknown, domain: "not a domain" } as Integration)).toEqual([]);
  });
});
