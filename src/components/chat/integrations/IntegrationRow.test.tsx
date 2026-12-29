import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { IntegrationLogo } from "./IntegrationRow";
import { brandColorFor, brandIconFor } from "./brandIcons";
import { curatedIntegrations, type Integration } from "@/lib/integrationsData";

const gmail = { id: "gmail", app: "gmail", name: "Gmail", description: "", category: "Mail", type: "oauth", domain: "gmail.com" } as Integration;
const unknown = { id: "some_new_app", app: "some_new_app", name: "Some New App", description: "", category: "Misc", type: "oauth", domain: "somenewapp.example.com", logoUrl: "https://cdn.example.com/logo.png" } as Integration;

describe("IntegrationLogo — one clean library (Simple Icons only)", () => {
  it("popular apps and catalogue aliases render a bundled glyph, no image", () => {
    for (const slug of ["gmail", "whatsapp", "notion", "whatsapp_business", "facebook_pages", "instagram_business", "youtube_data_api", "convertkit", "calcom"]) {
      expect(brandIconFor(slug), slug).toBeTruthy();
    }
    const { container } = render(<IntegrationLogo item={gmail} size={42} />);
    expect(container.querySelector("[data-brand-icon]")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-icon-placeholder]")).toBeNull();
  });
  it("apps without a glyph use their real Composio logo on the same tile", () => {
    const { container } = render(<IntegrationLogo item={unknown} size={42} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("https://cdn.example.com/logo.png");
    const noLogo = { ...unknown, logoUrl: undefined } as Integration;
    const { container: c2 } = render(<IntegrationLogo item={noLogo} size={42} />);
    expect(c2.querySelector("[data-icon-placeholder]")?.textContent).toBe("S");
  });
  it("every curated app resolves a brand color, whatever the slug format", () => {
    // Regression (Dec 29 2026): color keys were written "googlesheets"
    // while catalogue slugs are "google_sheets", so most icons fell
    // back to black. Lookup must normalize both sides.
    for (const item of curatedIntegrations) {
      expect(brandColorFor(item.app), item.app).toBeTruthy();
    }
    expect(brandColorFor("google_sheets")).toBe(brandColorFor("googlesheets"));
    expect(brandColorFor("whatsapp_business")).toBe("#25d366");
    expect(brandIconFor("email")).toBeTruthy();
  });
  it("letter tiles carry the brand color, glyphs render in it", () => {
    const slack = { id: "slack", app: "slack", name: "Slack", description: "", category: "Chat", type: "oauth" } as Integration;
    const { container } = render(<IntegrationLogo item={slack} size={42} />);
    const tile = container.firstElementChild as HTMLElement;
    expect(tile.style.background).toBe("rgb(97, 31, 105)");
    expect(container.querySelector("[data-icon-placeholder]")?.textContent).toBe("S");
    const sheets = { id: "google_sheets", app: "google_sheets", name: "Google Sheets", description: "", category: "Data", type: "oauth" } as Integration;
    const { container: c2 } = render(<IntegrationLogo item={sheets} size={42} />);
    expect((c2.querySelector("[data-brand-icon]") as HTMLElement)?.style.color).toBe("rgb(52, 168, 83)");
  });
});
