import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (name: string) => readFileSync(join(process.cwd(), "src/styles", name), "utf8");
const agentCss = read("agent.css");
const hubCss = read("agent-hub.css");
const authCss = read("auth-cue.css");
const profileCss = read("bot-profile.css");

/** Owner order 2026-12-15: bots are one clean solid colour everywhere
 *  (sign-in orbit, hub avatars, chat, calls, landing) — no fur texture,
 *  no gradients, no blue/purple. agent.css is the root: the landing
 *  inlines it verbatim and every bot surface renders .ag-orb. */
describe("bots are clean solid colour", () => {
  it("has no fur texture anywhere in bot styles", () => {
    for (const css of [agentCss, hubCss, authCss, profileCss]) {
      expect(css).not.toContain("fur-animal");
      expect(css).not.toContain("fur-texture");
      expect(css).not.toContain("--ag-fur");
      expect(css).not.toContain("mix-blend-mode");
    }
  });

  it("paints the orb body one solid colour with no shading layers", () => {
    const body = agentCss.match(/\.ag-orb__body \{([^}]*)\}/)?.[1] ?? "";
    expect(body).toContain("background: var(--ag-c1)");
    expect(body).toContain("box-shadow: none");
    expect(body).not.toContain("gradient");
    expect(agentCss).not.toContain(".ag-orb__body::after");
    expect(agentCss).not.toContain(".ag-orb__body::before");
    expect(agentCss).toContain("--ag-c1: #ec4899");
  });

  it("keeps hub avatars solid with no inset plush shading", () => {
    const avatar = hubCss.match(/\.hub-bot-avatar\[data-look\] \.ag-orb__body\{([^}]*)\}/)?.[1] ?? "";
    expect(avatar).toContain("background:var(--look-fill)!important");
    expect(avatar).toContain("box-shadow:none!important");
    expect(avatar).not.toContain("gradient");
    expect(hubCss).toContain("--hub-accent: #ec4899");
  });

  it("keeps the sign-in orbit solid pink-family, no blue or purple", () => {
    expect(authCss).toContain("--auth-agent-pink: #ec4899");
    expect(authCss).not.toContain("--auth-agent-blue");
    expect(authCss).not.toContain("--auth-agent-purple");
    expect(authCss).not.toContain("--auth-agent-teal");
    const orbit = authCss.match(/\.auth-agent-orbit \.ag-orb__body \{([^}]*)\}/)?.[1] ?? "";
    expect(orbit).toContain("background: var(--auth-agent-fill)");
    expect(orbit).not.toContain("gradient");
  });

  it("keeps bot profile cards solid pink, no purple gradient", () => {
    expect(profileCss).toContain('.bp-id-card[data-kind="soul"] { background: #ec4899; }');
    expect(profileCss).toContain('.bp-id-card[data-kind="memory"] { background: #be185d; }');
    expect(profileCss).not.toContain("gradient");
  });
});
