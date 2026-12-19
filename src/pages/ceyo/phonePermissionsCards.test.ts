import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const settings = readFileSync(join(process.cwd(), "src/pages/ceyo/CeyoSettings.tsx"), "utf8");
const css = readFileSync(join(process.cwd(), "src/styles/settings-polish.css"), "utf8");
const perms = settings.slice(settings.indexOf("function Permissions("), settings.indexOf("const MEMORY_PROMPT"));

describe("phone permissions page (direction 2 cards)", () => {
  it("renders one wide card per permission with footer status", () => {
    expect(perms).toContain('className="ceyo-perm-cards"');
    expect(perms).toContain('className="ceyo-perm-card"');
    expect(perms).toContain("ceyo-perm-card-foot");
    expect(perms).toContain("ceyo-perm-card-status");
    expect(css).toContain(".ceyo-permissions-screen .ceyo-perm-card");
    expect(css).toContain("border-radius: 26px");
    expect(css).toContain("prefers-reduced-motion");
  });
  it("keeps the real current permissions and handlers", () => {
    for (const marker of [
      'phoneOpenSettings("notifications")', 'phoneOpenSettings("contacts")',
      'phoneOpenSettings("location")', "requestMicCam", 'phoneOpenSettings("alarms")',
      'phoneOpenSettings("overlay")', 'phoneOpenSettings("full_screen_calls")',
      "devicePermissionKinds(native)",
    ]) expect(perms).toContain(marker);
  });
  it("shows approval immediately and keeps polling device readback", () => {
    expect(perms).toContain('if (allowed && kind === "notifications") setNotifState("granted")');
    expect(perms).toContain("setInterval");
    expect(perms).toContain("refreshDevice()");
  });
  it("has no dots, badges or skills section", () => {
    expect(perms).not.toMatch(/badge|skill/i);
  });
});
