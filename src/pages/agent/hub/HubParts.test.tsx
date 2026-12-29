import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BOT_SHAPES } from "./botLooks";
import { BotAvatar } from "./HubParts";

describe("live bot avatars (owner-approved preview v22)", () => {
  it("renders the nine approved bots with their own body + original eyes layers, no badge outside chat", () => {
    const { container } = render(
      <div>
        {BOT_SHAPES.map((s) => (
          <BotAvatar key={s.id} agent={{ name: s.id, color: "mono", isDefault: false }} look={{ shape: s.id, hex: "#ffffff" }} size={112} />
        ))}
      </div>,
    );
    const avatars = container.querySelectorAll(".hub-live-bot");
    expect(avatars).toHaveLength(9);
    const bodies = [...container.querySelectorAll(".hub-live-body")].map((i) => i.getAttribute("src"));
    const eyes = [...container.querySelectorAll(".hub-live-eyes-img")].map((i) => i.getAttribute("src"));
    expect(bodies[0]).toBe("/brand/characters/live/ceyo-body.webp");
    expect(eyes[0]).toBe("/brand/characters/live/ceyo-eyes.webp");
    expect(new Set(bodies).size).toBe(9);
    expect(new Set(eyes).size).toBe(9);
    expect(container.querySelectorAll(".hub-live-badge")).toHaveLength(0);
    expect(container.textContent).not.toContain("Aurora");
  });

  it("removed shapes map onto approved bots (black Ceyo -> red Ceyo)", () => {
    const { container } = render(<BotAvatar agent={{ name: "x", color: "mono", isDefault: false }} look={{ shape: "landing-ceyo-black", hex: "#ffffff" }} size={112} />);
    expect(container.querySelector(".hub-live-body")?.getAttribute("src")).toBe("/brand/characters/live/ceyo-body.webp");
    const aurora = render(<BotAvatar agent={{ name: "y", color: "mono", isDefault: false }} look={{ shape: "landing-aurora", hex: "#ffffff" }} size={112} />);
    expect(aurora.container.querySelector(".hub-live-bot")?.getAttribute("data-look")).toBe("shodi-stargazer");
  });

  it("badge + sleep only while working inside chat; plain picker only blinks", () => {
    const { container } = render(<BotAvatar agent={{ name: "w", color: "mono", isDefault: false }} look={{ shape: "shodi-anchor", hex: "#ffffff" }} size={112} state="tool" context="chat" />);
    expect(container.querySelector(".hub-live-bot")?.getAttribute("data-live-mode")).toBe("working");
    expect(container.querySelector(".hub-live-bot")?.className).toContain("show-badge");
    expect(container.querySelector(".hub-live-badge-txt")?.textContent).toBe("Working");
    const small = render(<BotAvatar agent={{ name: "s", color: "mono", isDefault: false }} look={{ shape: "shodi-anchor", hex: "#ffffff" }} size={24} />);
    expect(small.container.querySelector(".hub-live-badge")).toBeNull();
    expect(small.container.querySelector(".hub-live-eyes-img")).toBeTruthy();
    // Outside chat: working shows no badge, sleeping never sleeps.
    const outside = render(<BotAvatar agent={{ name: "o", color: "mono", isDefault: false }} look={{ shape: "shodi-anchor", hex: "#ffffff" }} size={112} state="tool" />);
    expect(outside.container.querySelector(".hub-live-badge")).toBeNull();
    const sleepy = render(<BotAvatar agent={{ name: "z", color: "mono", isDefault: false }} look={{ shape: "shodi-anchor", hex: "#ffffff" }} size={112} state="sleeping" />);
    expect(sleepy.container.querySelector(".hub-live-bot")?.getAttribute("data-live-mode")).not.toBe("sleep");
    const chatSleep = render(<BotAvatar agent={{ name: "c", color: "mono", isDefault: false }} look={{ shape: "shodi-anchor", hex: "#ffffff" }} size={54} state="sleeping" context="chat" />);
    expect(chatSleep.container.querySelector(".hub-live-bot")?.getAttribute("data-live-mode")).toBe("sleep");
    // Create picker: plain, idle, no badge, eyes (blink) only.
    const plain = render(<BotAvatar agent={{ name: "p", color: "mono", isDefault: false }} look={{ shape: "shodi-anchor", hex: "#ffffff" }} size={96} state="tool" context="plain" />);
    expect(plain.container.querySelector(".hub-live-bot")?.getAttribute("data-live-mode")).toBe("idle");
    expect(plain.container.querySelector(".hub-live-bot")?.className).toContain("hub-live-plain");
    expect(plain.container.querySelector(".hub-live-badge")).toBeNull();
    expect(plain.container.querySelector(".hub-live-eyes-img")).toBeTruthy();
  });
});

describe("chosen colour changes the robot", () => {
  it("body gets an exact tint table per colour, none for white; eyes stay original", () => {
    const renderHex = (hex: string) => render(<BotAvatar agent={{ name: "x", color: "mono", isDefault: false }} look={{ shape: "landing-ceyo", hex }} size={40} />).container;
    expect((renderHex("#ffffff").querySelector(".hub-live-body") as HTMLElement).style.filter).toBe("");
    for (const hex of ["#ec4899", "#14c96b", "#151515"]) {
      const c = renderHex(hex);
      expect((c.querySelector(".hub-live-body") as HTMLElement).style.filter).toContain("cc-tint-");
      expect((c.querySelector(".hub-live-eyes-img") as HTMLElement).style.filter).toBe("");
    }
  });
});
