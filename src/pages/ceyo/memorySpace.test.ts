import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const settings = readFileSync(join(process.cwd(), "src/pages/ceyo/CeyoSettings.tsx"), "utf8");
const css = readFileSync(join(process.cwd(), "src/styles/settings-polish.css"), "utf8");

describe("memory page direction 3 (Space)", () => {
  it("uses the space layout with the same current content and actions", () => {
    expect(settings).toContain('className="ceyo-memory-screen ceyo-memory-space"');
    for (const text of ["Bring your memories", "Export prompt", "Your memories", "Import memories", "Saved memories", "No saved memories yet.", "Delete this memory?"]) {
      expect(settings).toContain(text);
    }
  });
  it("renders wide cards with huge whitespace", () => {
    expect(css).toContain(".ceyo-memory-space .ceyo-memory-transfer");
    expect(css).toContain("border-radius: 28px");
    expect(css).toContain(".ceyo-memory-space .st-memory-list { display: grid; gap: 14px; }");
    expect(css).toContain("border-radius: 24px");
  });
});
