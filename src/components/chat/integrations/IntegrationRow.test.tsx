import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { IntegrationLogo } from "./IntegrationRow";
import { brandIconFor } from "./brandIcons";
import type { Integration } from "@/lib/integrationsData";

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
  it("apps without a glyph get the same clean letter tile — never a favicon or provider logo", () => {
    const { container } = render(<IntegrationLogo item={unknown} size={42} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("[data-icon-placeholder]")?.textContent).toBe("S");
  });
});
