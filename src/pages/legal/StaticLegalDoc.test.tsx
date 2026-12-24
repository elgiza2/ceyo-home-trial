import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StaticLegalDoc } from "./StaticLegalDoc";
import { legalRouteComponent } from "./LegalRoute";
import { LEGAL_DOCS, type LegalSlug } from "./documents";

// Regression guard: a legal route must never import the SPA shell. When it
// mounted SpaMount over the static document, an app boot/chunk failure
// replaced the policy with "Something went wrong" (live /refund). If any
// module in this import graph pulls in spaMount again, this mock throws
// at import time and the whole file fails.
vi.mock("@/lib/spaMount", () => {
  throw new Error("legal pages must not import the SPA shell");
});

const SLUGS = Object.keys(LEGAL_DOCS) as LegalSlug[];

describe("StaticLegalDoc", () => {
  afterEach(cleanup);

  it.each(SLUGS)("renders the %s document with plain links", (slug) => {
    render(<StaticLegalDoc slug={slug} />);
    expect(screen.getByText("Ceyo · Megsy LLC")).toBeTruthy();
    const home = screen.getByLabelText("Ceyo home");
    expect((home as HTMLAnchorElement).getAttribute("href")).toBe("/");
    const nav = screen.getByLabelText("Company & legal");
    for (const key of SLUGS) {
      const link = within(nav).getByText(LEGAL_DOCS[key].title);
      expect((link as HTMLAnchorElement).getAttribute("href")).toBe(`/${key}`);
    }
    const active = within(nav).getByText(LEGAL_DOCS[slug].title);
    expect(active.getAttribute("aria-current")).toBe("page");
    expect(screen.getAllByText("© 2026 Megsy LLC").length).toBeGreaterThan(0);
    expect(document.querySelector(".cx-md")).toBeTruthy();
  });

  it("uses a plain anchor for the home link, not the router", () => {
    const { container } = render(<StaticLegalDoc slug="about" />);
    expect(container.querySelector('a[href="/"]')).toBeTruthy();
  });
});

describe("legalRouteComponent", () => {
  afterEach(cleanup);

  it.each(SLUGS)("builds a route component that renders the %s doc", (slug) => {
    const Route = legalRouteComponent(slug);
    render(<Route />);
    const nav = screen.getByLabelText("Company & legal");
    expect(within(nav).getByText(LEGAL_DOCS[slug].title)).toBeTruthy();
    expect(document.querySelector(".cx-md")).toBeTruthy();
  });

  it("renders the refund policy itself, with no app error screen over it", () => {
    const Route = legalRouteComponent("refund");
    const { container } = render(<Route />);
    expect(screen.getByRole("heading", { name: "Refund Policy" })).toBeTruthy();
    expect(container.textContent).toContain("no automatic refund");
    expect(container.textContent).not.toContain("Something went wrong");
  });
});
