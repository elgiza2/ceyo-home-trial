import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import AuthAgentOrbit from "./AuthAgentOrbit";

describe("AuthAgentOrbit (registration screen)", () => {
  it("main Ceyo character is red, never mono/black", () => {
    const { container } = render(<AuthAgentOrbit />);
    expect(container.querySelector('[data-agent-color="mono"]')).toBeNull();
    const ceyoBodies = container.querySelectorAll('[data-character="ceyo"] .cc-body');
    expect(ceyoBodies.length).toBeGreaterThan(0);
    ceyoBodies.forEach((img) =>
      expect(img.getAttribute("src")).toBe("/brand/characters/ceyo-red.webp"),
    );
  });
});
