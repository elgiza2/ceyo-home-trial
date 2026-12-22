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
    renderShell(true, "/");
    expect(screen.getByRole("navigation", { name: "Desktop navigation" })).toBeInTheDocument();
    expect(screen.getByText("Workspace")).toBeInTheDocument();
    expect(screen.getByText("Wallet")).toBeInTheDocument();
    expect(screen.getByText("Plans")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.getByText("Integrations")).toBeInTheDocument();
  });
  it("marks the current destination", () => {
    renderShell(true, "/wallet");
    expect(screen.getByRole("button", { name: "Wallet" })).toHaveAttribute("aria-current", "page");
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
    renderShell(true, "/wallet");
    fireEvent.click(screen.getByRole("button", { name: "Ceyo" }));
    expect(screen.getByRole("button", { name: "Workspace" })).toHaveAttribute("aria-current", "page");
  });
});

import { isDesktopAppRoute } from "./DesktopAppShell";
import { readFileSync } from "node:fs";

describe("desktop design separation", () => {
  it("enables the desktop frame on every signed-in app page", () => {
    for (const path of ["/", "/index", "/chat", "/library", "/library/preview/1", "/settings", "/settings/apps", "/wallet", "/usage", "/profile"]) {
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
