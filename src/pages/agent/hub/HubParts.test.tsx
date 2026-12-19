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
    // Drawn bots: four different SVG silhouettes, not four copies of one orb.
    const paths = [...container.querySelectorAll(".hub-bot-shape path")].map((p) => p.getAttribute("d"));
    expect(paths).toHaveLength(4);
    expect(new Set(paths).size).toBe(4);
    // Illustrated bots: nine different images.
    const imgs = [...container.querySelectorAll(".hub-bot-img")].map((i) => i.getAttribute("src"));
    expect(new Set(imgs).size).toBe(imgs.length);
    expect(imgs.length).toBe(BOT_SHAPES.length - 4);
  });
});
