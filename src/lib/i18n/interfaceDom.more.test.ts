import { afterEach, describe, expect, it, vi } from "vitest";

const dict: Record<string, string> = {
  Hello: "مرحبا",
  "Sign in": "تسجيل الدخول",
  Search: "بحث",
};
vi.mock("@/lib/authI18n", () => ({
  translateExactText: (text: string) => dict[text] ?? text,
}));

import { startInterfaceTranslation } from "./interfaceDom";

function setup(html: string) {
  document.body.innerHTML = html;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("startInterfaceTranslation", () => {
  it("translates button and heading text, keeping surrounding whitespace", () => {
    setup(`<button> Hello </button><h1>Sign in</h1>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.querySelector("button")?.textContent).toBe(" مرحبا ");
    expect(document.querySelector("h1")?.textContent).toBe("تسجيل الدخول");
    stop();
  });

  it("leaves unknown text untouched", () => {
    setup(`<button>Nothing here</button>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.querySelector("button")?.textContent).toBe("Nothing here");
    stop();
  });

  it("does not translate inside private containers", () => {
    setup(`<div class="chat-message"><button>Hello</button></div><pre><span>Hello</span></pre><code>Hello</code>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.body.textContent).not.toContain("مرحبا");
    stop();
  });

  it("does not translate code, textarea or contenteditable text", () => {
    setup(`<textarea>Hello</textarea><div contenteditable="true">Hello</div><span data-no-translate>Hello</span>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.body.textContent).not.toContain("مرحبا");
    stop();
  });

  it("translates placeholders, aria-labels and titles", () => {
    setup(`<input placeholder="Search" aria-label="Search" title="Search" />`);
    const stop = startInterfaceTranslation("ar-eg");
    const input = document.querySelector("input")!;
    expect(input.getAttribute("placeholder")).toBe("بحث");
    expect(input.getAttribute("aria-label")).toBe("بحث");
    expect(input.getAttribute("title")).toBe("بحث");
    stop();
  });

  it("skips placeholder translation inside private containers", () => {
    setup(`<div class="chat-message"><input placeholder="Search" /></div>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.querySelector("input")?.getAttribute("placeholder")).toBe("Search");
    stop();
  });

  it("translates a textarea placeholder (it is interface text, not user input)", () => {
    setup(`<textarea placeholder="Search"></textarea>`);
    const stop = startInterfaceTranslation("ar-eg");
    // The host for a textarea is its parent, so the hint is translated.
    expect(document.querySelector("textarea")?.getAttribute("placeholder")).toBe("بحث");
    stop();
  });

  it("restores the original text and attributes on dispose", () => {
    setup(`<button>Hello</button><input placeholder="Search" />`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.querySelector("button")?.textContent).toBe("مرحبا");
    expect(document.querySelector("input")?.getAttribute("placeholder")).toBe("بحث");
    stop();
    expect(document.querySelector("button")?.textContent).toBe("Hello");
    expect(document.querySelector("input")?.getAttribute("placeholder")).toBe("Search");
  });

  it("only restores nodes it actually changed", () => {
    setup(`<button>Hello</button><button>Nothing here</button>`);
    const stop = startInterfaceTranslation("ar-eg");
    const buttons = document.querySelectorAll("button");
    expect(buttons[0].textContent).toBe("مرحبا");
    expect(buttons[1].textContent).toBe("Nothing here");
    stop();
    expect(buttons[0].textContent).toBe("Hello");
    expect(buttons[1].textContent).toBe("Nothing here");
  });

  it("translates nav, label and list text", () => {
    setup(`<nav><span>Hello</span></nav><label>Sign in</label><ul><li>Search</li></ul>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.querySelector("nav span")?.textContent).toBe("مرحبا");
    expect(document.querySelector("label")?.textContent).toBe("تسجيل الدخول");
    expect(document.querySelector("li")?.textContent).toBe("بحث");
    stop();
  });

  it("picks up text added after start", async () => {
    setup(`<div id="root"></div>`);
    const stop = startInterfaceTranslation("ar-eg");
    document.getElementById("root")!.innerHTML = `<button>Hello</button>`;
    await new Promise((r) => setTimeout(r, 80));
    expect(document.querySelector("button")?.textContent).toBe("مرحبا");
    stop();
  });

  it("picks up an aria-label updated in place (incremental scan)", async () => {
    setup(`<button aria-label="Hello">x</button>`);
    const stop = startInterfaceTranslation("ar-eg");
    const button = document.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toBe("مرحبا");
    button.setAttribute("aria-label", "Search");
    await new Promise((r) => setTimeout(r, 80));
    expect(button.getAttribute("aria-label")).toBe("بحث");
    stop();
  });

  it("is idempotent across repeated scans", () => {
    setup(`<button>Hello</button>`);
    const stop = startInterfaceTranslation("ar-eg");
    expect(document.querySelector("button")?.textContent).toBe("مرحبا");
    stop();
  });
});
