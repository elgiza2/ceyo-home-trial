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

describe("chosen colour changes the robot", () => {
  it("image robots get a different tint filter per colour, none for white", () => {
    const renderHex = (hex: string) => render(<BotAvatar agent={{ name: "x", color: "mono", isDefault: false }} look={{ shape: "landing-ceyo-black", hex }} size={40} />).container.querySelector(".hub-bot-img") as HTMLElement;
    expect(renderHex("#ffffff").style.filter).toBe("");
    const pink = renderHex("#ec4899").style.filter;
    const green = renderHex("#14c96b").style.filter;
    const black = renderHex("#151515").style.filter;
    expect(pink).toBeTruthy(); expect(green).toBeTruthy(); expect(black).toBeTruthy();
    expect(new Set([pink, green, black]).size).toBe(3);
  });
  it("drawn robots recolor their gradient and instances do not share ids", () => {
    const { container } = render(<div>
      <BotAvatar agent={{ name: "a", color: "mono", isDefault: false }} look={{ shape: "landing-lavender", hex: "#14c96b" }} size={40} />
      <BotAvatar agent={{ name: "b", color: "mono", isDefault: false }} look={{ shape: "landing-lavender", hex: "#ec4899" }} size={40} />
      <BotAvatar agent={{ name: "c", color: "mono", isDefault: false }} look={{ shape: "landing-aurora", hex: "#ff6a00" }} size={40} />
    </div>);
    const stops = [...container.querySelectorAll("stop")].map((n) => n.getAttribute("stop-color"));
    expect(stops).toContain("#14c96b");
    expect(stops).toContain("#ec4899");
    expect(stops).toContain("#ff6a00");
    const ids = [...container.querySelectorAll("radialGradient, linearGradient")].map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
