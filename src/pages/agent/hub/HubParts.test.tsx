import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BOT_SHAPES } from "./botLooks";
import { BotAvatar } from "./HubParts";

describe("bot shape picker avatars (create + edit share this)", () => {
  it("renders every shape distinctly with no background disc", () => {
    const { container } = render(
      <div>
        {BOT_SHAPES.map((s) => (
          <BotAvatar key={s.id} agent={{ name: s.id, color: "mono", isDefault: false }} look={{ shape: s.id, hex: "#ec4899" }} size={40} />
        ))}
      </div>,
    );
    const avatars = container.querySelectorAll(".hub-bot-avatar");
    expect(avatars).toHaveLength(BOT_SHAPES.length);
    // First four are the landing robots: lavender + aurora drawn as SVG,
    // Ceyo red + Ceyo black from brand images (owner order Dec 23, 2026).
    const drawn = [...container.querySelectorAll(".hub-bot-shape")].map((p) => p.getAttribute("data-shape"));
    expect(drawn).toEqual(["landing-lavender", "landing-aurora"]);
    const imgs = [...container.querySelectorAll(".hub-bot-img")].map((i) => i.getAttribute("src"));
    expect(imgs.slice(0, 2)).toEqual(["/brand/ceyo-char-red.webp", "/brand/ceyo-char.webp"]);
    expect(new Set(imgs).size).toBe(imgs.length);
    expect(imgs.length).toBe(BOT_SHAPES.length - 2);
  });
});
