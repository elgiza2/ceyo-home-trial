import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import LegalDocPage, { DocMarkdown } from "./LegalDocPage";
import { LEGAL_DOCS, type LegalSlug } from "./documents";

const SLUGS = Object.keys(LEGAL_DOCS) as LegalSlug[];

describe("LegalDocPage", () => {
  afterEach(cleanup);

  it.each(SLUGS)("renders the %s document with its nav and footer", (slug) => {
    render(<MemoryRouter><LegalDocPage slug={slug} /></MemoryRouter>);
    expect(document.title).toBe(`${LEGAL_DOCS[slug].title} — Ceyo · Megsy LLC`);
    expect(screen.getByText("Ceyo · Megsy LLC")).toBeTruthy();
    // All seven docs are linked in the side nav (the title also appears in the body).
    const nav = screen.getByLabelText("Company & legal");
    for (const key of SLUGS) {
      expect(within(nav).getByText(LEGAL_DOCS[key].title)).toBeTruthy();
    }
    // The active doc is marked as the current page.
    const active = within(nav).getByText(LEGAL_DOCS[slug].title).closest("a")!;
    expect(active.getAttribute("aria-current")).toBe("page");
    expect(active.getAttribute("href")).toBe(`/${slug}`);
    // Footer (the email and copyright also appear in the document body).
    expect(screen.getAllByText("© 2026 Megsy LLC").length).toBeGreaterThan(0);
    expect(screen.getAllByText("hello@ceyo.si").length).toBeGreaterThan(0);
    // No unverified directory-listing claims in the footer.
    expect(screen.queryByText("Toolpilot")).toBeNull();
    expect(screen.getByText("Subscription & refunds")).toBeTruthy();
  });

  it("renders the markdown body", () => {
    render(<MemoryRouter><LegalDocPage slug="terms" /></MemoryRouter>);
    expect(document.querySelector(".cx-md")).toBeTruthy();
    expect(document.querySelector(".cx-md")!.textContent!.length).toBeGreaterThan(100);
  });

  it("has a back button", () => {
    render(<MemoryRouter><LegalDocPage slug="privacy" /></MemoryRouter>);
    expect(screen.getByLabelText("Back")).toBeTruthy();
  });
});

describe("DocMarkdown links", () => {
  afterEach(cleanup);

  it("keeps internal links inside the router", () => {
    render(<MemoryRouter><DocMarkdown source="[Terms](/terms)" /></MemoryRouter>);
    const a = screen.getByText("Terms");
    expect(a.getAttribute("href")).toBe("/terms");
    expect(a.getAttribute("target")).toBeNull();
  });

  it("opens external links in a new tab", () => {
    render(<MemoryRouter><DocMarkdown source="[Web](https://example.com)" /></MemoryRouter>);
    const a = screen.getByText("Web");
    expect(a.getAttribute("href")).toBe("https://example.com");
    expect(a.getAttribute("target")).toBe("_blank");
    expect(a.getAttribute("rel")).toBe("noreferrer");
  });

  it("does not add a target to mailto links", () => {
    render(<MemoryRouter><DocMarkdown source="[Mail](mailto:ceo@example.com)" /></MemoryRouter>);
    const a = screen.getByText("Mail");
    expect(a.getAttribute("target")).toBeNull();
  });

  it("renders GFM tables", () => {
    render(<MemoryRouter><DocMarkdown source={"| A | B |\n|---|---|\n| 1 | 2 |"} /></MemoryRouter>);
    expect(document.querySelector("table")).toBeTruthy();
  });
});
