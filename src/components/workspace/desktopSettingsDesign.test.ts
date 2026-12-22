import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const desktopCss = readFileSync(join(process.cwd(), "src/styles/desktop-app.css"), "utf8");
const settings = readFileSync(join(process.cwd(), "src/pages/ceyo/CeyoSettings.tsx"), "utf8");
const settingsCss = readFileSync(join(process.cwd(), "src/styles/settings-polish.css"), "utf8");

describe("desktop Settings design", () => {
  it("scopes the unified settings design to the desktop frame", () => {
    expect(desktopCss).toContain("@media (min-width: 1024px)");
    expect(desktopCss).toContain(".ceyo-app-frame[data-desktop-enabled] .agent-hub.ceyo-page.ceyo-settings");
    expect(desktopCss).toContain(".ceyo-app-frame[data-desktop-enabled] .cn-page");
    expect(desktopCss).toContain('aside[data-app-sidebar="true"]');
  });

  it("keeps connectors inside the frame instead of covering the rail", () => {
    expect(desktopCss).toMatch(/\.cn-page \{\s+position: absolute;/);
  });

  it("renders the Settings title for desktop while hiding it on the phone sheet", () => {
    expect(settings).toContain('className="app-page-title ceyo-settings-title"');
    expect(settingsCss).toContain(".ceyo-settings-main .ceyo-settings-title { display: none; }");
    expect(desktopCss).toContain(".ceyo-settings .ceyo-settings-title");
  });
});
