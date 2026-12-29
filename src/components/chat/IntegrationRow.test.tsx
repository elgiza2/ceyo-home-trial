import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import IntegrationRow, { IntegrationLogo } from "./integrations/IntegrationRow";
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
  it("unknown app gets the clean letter tile, no remote image", () => {
    const app = item({ id: "some_new_app", app: "some_new_app", name: "Some New App", domain: "somenewapp.example.com", pipedreamSlug: "some_new_app" });
    const { container } = render(<IntegrationLogo item={app} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("S")).toBeInTheDocument();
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

