import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AgentOrb, characterForColor } from "./AgentOrb";

describe("AgentOrb", () => {
  it.each(["thinking", "tool"] as const)("keeps the bot character while %s", (state) => {
    const { container } = render(<AgentOrb state={state} size={24} />);
    expect(container.querySelector(`.ag-orb[data-state='${state}']`)).not.toBeNull();
    expect(container.querySelector(".megsy-thinking-star")).toBeNull();
  });
  it("keeps the classic orb when character=classic (existing first shape)", () => {
    const { container } = render(<AgentOrb state="idle" size={24} character="classic" />);
    expect(container.querySelector(".ag-orb[data-character='classic'] .ag-orb__body")).not.toBeNull();
  });
  it.each(["ceyo", "lavender", "aurora"] as const)("renders chosen character %s in thinking state with blinking eyes", (character) => {
    const { container } = render(<AgentOrb state="thinking" size={40} character={character} />);
    const el = container.querySelector(`.ag-orb[data-character='${character}'][data-state='thinking']`);
    expect(el).not.toBeNull();
    expect(el!.querySelectorAll(".cc-eye").length).toBe(2);
    expect(el!.querySelector("style")!.textContent).toContain("cc-blink 2.2s");
    expect(el!.querySelector("style")!.textContent).toContain('data-state="thinking"');
  });
  it.each(["ceyo", "lavender", "aurora"] as const)("recolours %s with the picked hex, original without", (character) => {
    const { container } = render(<AgentOrb state="idle" size={40} character={character} hex="#ff2d46" />);
    expect(container.innerHTML.toLowerCase()).toContain("rgb(255, 45, 70)");
    const plain = render(<AgentOrb state="idle" size={40} character={character} />);
    expect(plain.container.querySelector(".cc-tint")).toBeNull();
  });
  it("maps colours to the 3 chosen characters", () => {
    expect(characterForColor("aurora")).toBe("aurora");
    expect(characterForColor("ocean")).toBe("aurora");
    expect(characterForColor("rose")).toBe("lavender");
    expect(characterForColor("mono")).toBe("ceyo");
    expect(characterForColor("ember")).toBe("ceyo");
  });
});

describe("AgentOrb red main character (black-on-black fix)", () => {
  it("default ceyo character uses red body, hex keeps tintable black body", () => {
    const { container, rerender } = render(<AgentOrb character="ceyo" size={40} />);
    expect(container.querySelector(".cc-body")?.getAttribute("src")).toBe("/brand/characters/ceyo-red.webp");
    rerender(<AgentOrb character="ceyo" size={40} hex="#22c55e" />);
    expect(container.querySelector(".cc-body")?.getAttribute("src")).toBe("/brand/characters/ceyo.webp");
    // Old near-black default hex must never render the black body again.
    rerender(<AgentOrb character="ceyo" size={40} hex="#0a0605" />);
    expect(container.querySelector(".cc-body")?.getAttribute("src")).toBe("/brand/characters/ceyo-red.webp");
    expect(container.querySelector(".cc-tint")).toBeNull();
  });
});
