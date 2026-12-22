import { describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { DesktopAppShell } from "./DesktopAppShell";

const renderShell = (signedIn: boolean, path = "/") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <DesktopAppShell signedIn={signedIn}><p>App content</p></DesktopAppShell>
    </MemoryRouter>,
  );

describe("DesktopAppShell", () => {
  it("renders children", () => {
    renderShell(true);
    expect(screen.getByText("App content")).toBeInTheDocument();
  });
  it("shows the desktop rail when signed in on a known route", () => {
    renderShell(true, "/settings");
    expect(screen.getByRole("navigation", { name: "Desktop navigation" })).toBeInTheDocument();
    expect(screen.getByText("Workspace")).toBeInTheDocument();
    expect(screen.queryByText("Wallet")).toBeNull(); // no /wallet route exists; a dead link must not render
    expect(screen.getByText("Plans")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Integrations")).toBeInTheDocument();
  });
  it("marks the current destination", () => {
    renderShell(true, "/library");
    expect(screen.getByRole("button", { name: "Library" })).toHaveAttribute("aria-current", "page");
  });
  it("hides the rail when signed out", () => {
    renderShell(false, "/");
    expect(screen.queryByRole("navigation", { name: "Desktop navigation" })).toBeNull();
    expect(screen.getByText("App content")).toBeInTheDocument();
  });
  it("hides the rail on unknown routes", () => {
    renderShell(true, "/some-random-page");
    expect(screen.queryByRole("navigation", { name: "Desktop navigation" })).toBeNull();
  });
  it("collapses and expands the rail", () => {
    renderShell(true, "/");
    const btn = screen.getByRole("button", { name: "Collapse sidebar" });
    fireEvent.click(btn);
    expect(screen.getByRole("button", { name: "Expand sidebar" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(screen.getByRole("button", { name: "Collapse sidebar" })).toBeInTheDocument();
  });
  it("brand button navigates home", () => {
    const { container } = renderShell(true, "/library");
    fireEvent.click(screen.getByRole("button", { name: "Ceyo" }));
    expect(container.querySelector(".ceyo-app-frame")).toHaveAttribute("data-hub-route", "true");
  });
  it("marks the hub route so the bot list is the only left column", () => {
    const { container } = renderShell(true, "/");
    expect(container.querySelector(".ceyo-app-frame")).toHaveAttribute("data-hub-route", "true");
  });
});

import { isDesktopAppRoute } from "./DesktopAppShell";
import { readFileSync } from "node:fs";

describe("desktop design separation", () => {
  it("enables the desktop frame on every signed-in app page", () => {
    for (const path of ["/", "/index", "/chat", "/library", "/library/preview/1", "/settings", "/settings/apps", "/usage", "/profile"]) {
      expect(isDesktopAppRoute(path), path).toBe(true);
    }
  });
  it("keeps landing, auth, onboarding and legal out of the desktop frame", () => {
    for (const path of ["/landing", "/auth", "/login", "/onboarding", "/welcome", "/pricing", "/privacy", "/docs", "/some-random-page"]) {
      expect(isDesktopAppRoute(path), path).toBe(false);
    }
  });
  it("shows Chat and Library in the desktop rail", () => {
    renderShell(true, "/chat");
    expect(screen.getByRole("button", { name: "Chat" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByText("Library")).toBeInTheDocument();
  });
  it("scopes every desktop-clean rule to >=1024px desktop frame only", () => {
    const css = readFileSync("src/styles/desktop-clean.css", "utf8");
    expect(css).toContain("@media (min-width: 1024px)");
    const selectors = css.split("\n").filter((line) => line.trim().endsWith("{") && !line.trim().startsWith("@") && !line.trim().startsWith("/*") && !line.trim().startsWith("*"));
    for (const selector of selectors) {
      expect(selector, selector).toContain(".ceyo-app-frame[data-desktop-enabled]");
    }
  });
});

describe("desktop reference colours", () => {
  it("scopes reference rules to the desktop frame and uses Ceyo colours", () => {
    const css = readFileSync("src/styles/desktop-reference.css", "utf8");
    expect(css).toContain("@media (min-width: 1024px)");
    expect(css).toContain("#ff3d2e");
    expect(css).toContain("#ff7a00");
    const selectors = css.split("\n").filter((line) => line.trim().endsWith("{") && !line.trim().startsWith("@") && !line.trim().startsWith("/*") && !line.trim().startsWith("*"));
    for (const selector of selectors) {
      expect(
        selector.includes(".ceyo-app-frame[data-desktop-enabled]") ||
        selector.includes(".ceyo-desktop-only") ||
        selector.includes(".ceyo-desktop-inspector") ||
        selector.includes('html[data-theme="light"] .ceyo-app-frame') ||
        selector.includes('html[data-theme="dark"] .ceyo-app-frame') ||
        selector.includes('html:not([data-theme="light"]) .ceyo-app-frame'),
        selector,
      ).toBe(true);
    }
  });
  it("keeps reference surfaces neutral with orange as accent only", () => {
    const css = readFileSync("src/styles/desktop-reference.css", "utf8");
    expect(css).toContain("--desktop-bg: #ffffff");
    expect(css).toContain("--desktop-surface: #fbfbfc");
    expect(css).toContain("--desktop-bg: #0a0a0b");
    expect(css).toContain("grid-template-columns: 292px minmax(0, 1fr)");
    expect(css).toContain("grid-template-columns: 292px minmax(0, 1fr) 320px");
    expect(css).not.toContain("#fffaf5");
    expect(css).not.toContain("#fff1e6");
    expect(css).not.toContain("background: var(--ceyo-gradient) !important; color: #fff !important; border-end");
    expect(css).toContain("background: transparent !important; box-shadow: none !important");
  });
  it("desktop auth is one centred neutral card, not a split hero", () => {
    const css = readFileSync("src/components/auth/desktop-auth.css", "utf8");
    expect(css).toContain("place-items: center");
    expect(css).toContain(".dauth-pitch { display: none; }");
    expect(css).toContain("border-radius: 24px");
    expect(css).not.toContain("grid-template-columns: minmax(0, 1.15fr)");
    expect(css).not.toContain("radial-gradient");
  });
  it("desktop auth has no golden-towers media or amber palette", () => {
    const tsx = readFileSync("src/components/auth/DesktopAuth.tsx", "utf8");
    const css = readFileSync("src/components/auth/desktop-auth.css", "utf8");
    expect(tsx).not.toContain("cloudfront");
    expect(css).not.toContain("#F59A08");
    expect(css).toContain("#ff7a00");
  });
});
