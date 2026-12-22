import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const settings = readFileSync(join(process.cwd(), "src/pages/ceyo/CeyoSettings.tsx"), "utf8");
const css = readFileSync(join(process.cwd(), "src/styles/settings-polish.css"), "utf8");
const computer = settings.slice(settings.indexOf("function Computer("), settings.indexOf("function Permissions("));

describe("agent computer settings screen (direction 3)", () => {
  it("renders the calm screen frame with status and animated cursor", () => {
    expect(computer).toContain('className="ceyo-computer-screen"');
    expect(computer).toContain("ceyo-computer-frame");
    expect(computer).toContain("ceyo-computer-cursor");
    expect(css).toContain("@keyframes ceyo-computer-cursor");
    expect(css).toContain("prefers-reduced-motion");
  });
  it("keeps the real current content and actions", () => {
    for (const marker of ["Ceyo Desktop", "makePairCode", "copyPairCode", "revoke(d.id, d.name)", "cyclePerm(id)", "setAutoStart"]) {
      expect(computer).toContain(marker);
    }
  });
  it("has no dots, badges or skills section", () => {
    expect(computer).not.toMatch(/badge|skill/i);
  });
  it("shows computer.ceyo.si as coming soon, never a dead link", () => {
    // No DNS for computer.ceyo.si yet: the row must say so and open nothing,
    // while the pairing feature (code, devices, permissions) stays in place.
    expect(computer).not.toContain('window.open("https://computer.ceyo.si');
    expect(computer).toContain("Coming soon");
    expect(computer).toContain("قريبًا");
    expect(computer).toMatch(/Computer pairing page"[^>]*disabled/);
  });
});
