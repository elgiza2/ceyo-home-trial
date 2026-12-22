import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { landingRedirect, surfaceFor } from "@/config/domains";

const page = readFileSync(join(process.cwd(), "src/pages/ceyo/ComputerPage.tsx"), "utf8");
const routes = readFileSync(join(process.cwd(), "src/routes-app/AppRoutes.tsx"), "utf8");

describe("computer.ceyo.si pairing surface", () => {
  it("is its own surface and only serves pairing/auth/api paths", () => {
    expect(surfaceFor("computer.ceyo.si")).toBe("computer");
    expect(landingRedirect("computer.ceyo.si", "/")).toBeNull();
    expect(landingRedirect("computer.ceyo.si", "/auth")).toBeNull();
    expect(landingRedirect("computer.ceyo.si", "/settings")).toBe("https://computer.ceyo.si/");
  });
  it("has a real pairing-code input wired to the desktop bridge", () => {
    expect(page).toContain('autoComplete="one-time-code"');
    expect(page).toContain("b.pair(clean)");
    expect(page).toContain("desktopCreatePairingCode");
    expect(page).toContain("Ceyo-Setup-1.0.1.exe");
  });
  it("never shows raw Supabase env errors to the user", () => {
    expect(page).toContain("Missing Supabase|not set up");
    expect(page).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });
  it("routes /computer everywhere and / on the computer host", () => {
    expect(routes).toContain('path="/computer"');
    expect(routes).toContain("isComputerHost()");
  });
});
