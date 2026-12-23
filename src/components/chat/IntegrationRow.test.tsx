import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import IntegrationRow, { IntegrationLogo, integrationDomain, logoSources } from "./integrations/IntegrationRow";
import type { Integration } from "@/lib/integrationsData";

const item = (over: Partial<Integration> = {}): Integration => ({
  id: "gmail", app: "Gmail", name: "Gmail", description: "Email from Google",
  domain: "gmail.com", pipedreamSlug: "gmail", ...over,
} as Integration);

describe("IntegrationLogo", () => {
  it("renders the bundled local glyph, no remote image", () => {
    const { container } = render(<IntegrationLogo item={item()} />);
    expect(container.querySelector("[data-brand-icon]")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
  it("sizes the logo", () => {
    const { container } = render(<IntegrationLogo item={item()} size={24} />);
    const span = container.firstChild as HTMLElement;
    expect(span.style.width).toBe("24px");
    expect(span.style.height).toBe("24px");
  });
  it("favicon error falls back to the letter tile (no chain)", () => {
    const app = item({ id: "some_new_app", app: "some_new_app", name: "Some New App", domain: "somenewapp.example.com", pipedreamSlug: "some_new_app" });
    render(<IntegrationLogo item={app} />);
    fireEvent.error(screen.getByAltText("Some New App"));
    expect(screen.queryByAltText("Some New App")).toBeNull();
    expect(screen.getByText("S")).toBeInTheDocument();
  });
});

describe("favicon fallback icons", () => {
  it("facebook renders its local glyph", () => {
    const fb = item({ id: "facebook", app: "facebook", name: "Facebook", domain: "facebook.com", pipedreamSlug: "facebook" });
    const { container } = render(<IntegrationLogo item={fb} size={40} />);
    expect(container.querySelector("[data-brand-icon]")).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
  it("favicon sources fill the tile (square app icon)", () => {
    const app = item({ id: "some_new_app", app: "some_new_app", name: "Some New App", domain: "somenewapp.example.com", pipedreamSlug: "some_new_app" });
    const { container } = render(<IntegrationLogo item={app} size={40} />);
    const tile = container.firstChild as HTMLElement;
    const img = screen.getByAltText("Some New App");
    expect(tile.dataset.fullBleed).toBe("true");
    expect(img.style.objectFit).toBe("cover");
  });
});

describe("IntegrationRow", () => {
  it("renders name and description", () => {
    render(<IntegrationRow item={item()} connected={false} busy={false} onOpen={() => {}} />);
    expect(screen.getByText("Gmail")).toBeInTheDocument();
    expect(screen.getByText("Email from Google")).toBeInTheDocument();
  });
  it("calls onOpen when clicked", () => {
    const onOpen = vi.fn();
    render(<IntegrationRow item={item()} connected={false} busy={false} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Gmail" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  it("shows a check when connected", () => {
    const { container } = render(<IntegrationRow item={item()} connected busy={false} onOpen={() => {}} />);
    expect(container.querySelector(".text-primary")).not.toBeNull();
  });
  it("shows a spinner when busy", () => {
    const { container } = render(<IntegrationRow item={item()} connected={false} busy onOpen={() => {}} />);
    expect(container.querySelector(".animate-spin")).not.toBeNull();
  });
  it("has a minimum height of 60px", () => {
    render(<IntegrationRow item={item()} connected={false} busy={false} onOpen={() => {}} />);
    expect(screen.getByRole("button", { name: "Gmail" })).toHaveStyle({ minHeight: "60px" });
  });
});

describe("wrong-icon fixes (local glyphs, Dec 23 2026)", () => {
  it("jira/google_analytics/whatsapp render local glyphs, never composio", () => {
    for (const slug of ["jira", "google_analytics", "whatsapp"]) {
      const app = item({ id: slug, app: slug, name: slug, logoUrl: `https://logos.composio.dev/api/${slug}` });
      const { container, unmount } = render(<IntegrationLogo item={app} />);
      expect(container.querySelector("[data-brand-icon]")).toBeTruthy();
      expect(container.querySelector("img")).toBeNull();
      unmount();
    }
  });
});

describe("favicon from official website domain (owner Dec 12 03:38)", () => {
  it("unknown app uses its catalogue website domain, not a name guess", () => {
    const app = item({ id: "some_new_app", app: "some_new_app", name: "Some New App", domain: "somenewapp.example.com", pipedreamSlug: "some_new_app", logoUrl: undefined });
    expect(integrationDomain(app)).toBe("somenewapp.example.com");
    const sources = logoSources(app);
    expect(sources).toContain("https://www.google.com/s2/favicons?domain=somenewapp.example.com&sz=128");
    expect(sources).toHaveLength(1);
  });
  it("curated domain beats parent-company catalogue domain (jira)", () => {
    const jira = item({ id: "jira", app: "jira", name: "Jira", domain: "atlassian.com", pipedreamSlug: "jira" });
    expect(integrationDomain(jira)).toBe("jira.atlassian.com");
  });
  it("no domain anywhere -> no favicon sources, letter tile only", () => {
    const app = item({ id: "mystery", app: "mystery", name: "Mystery", domain: undefined, pipedreamSlug: "mystery", logoUrl: undefined });
    expect(integrationDomain(app)).toBeUndefined();
    expect(logoSources(app).some((x) => x.includes("favicons") || x.includes("favicon.ico"))).toBe(false);
  });
  it("broken-logo apps resolve a real favicon domain (stripe/productboard/opentable)", () => {
    for (const [slug, domain] of [["stripe", "stripe.com"], ["productboard", "productboard.com"], ["open_table", "opentable.com"]] as const) {
      const app = item({ id: slug, app: slug, name: slug, domain: undefined, pipedreamSlug: slug, logoUrl: `https://logos.composio.dev/api/${slug}` });
      expect(integrationDomain(app)).toBe(domain);
      // stripe has a local glyph; the rest resolve one favicon from the domain
      if (slug !== "stripe") expect(logoSources(app)).toContain(`https://www.google.com/s2/favicons?domain=${domain}&sz=128`);
    }
  });
});
