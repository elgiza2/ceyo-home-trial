import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The inline boot script is a template literal: a single backslash vanishes and
// turns a regex into a syntax error, so the whole script silently never runs.
describe("THEME_BOOT_SCRIPT", () => {
  const source = readFileSync("src/routes/__root.tsx", "utf8");
  const raw = source.match(/const THEME_BOOT_SCRIPT = `([\s\S]*?)`;/)![1];
  const script = new Function("return `" + raw + "`")() as string;

  it.each([["/terms", "light"], ["/pricing", "light"], ["/chat", "dark"]])("runs and themes %s %s", (path, theme) => {
    window.history.replaceState({}, "", path);
    localStorage.clear();
    document.documentElement.removeAttribute("data-theme");
    new Function(script)();
    expect(document.documentElement.getAttribute("data-theme")).toBe(theme);
  });
});
