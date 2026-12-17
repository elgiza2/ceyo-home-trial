// @vitest-environment node
import { describe, expect, it } from "vitest";
import { BOT_LANGS, botLang, botsKeyboard, chunkText, helpText, mainKeyboard, parseCommand, welcomeText } from "./telegramBot";

describe("parseCommand", () => {
  it("parses commands with bot suffix and args", () => {
    expect(parseCommand("/bots")).toEqual({ command: "bots", arg: "" });
    expect(parseCommand("/start@CeyoBot abc")).toEqual({ command: "start", arg: "abc" });
    expect(parseCommand("/HELP")).toEqual({ command: "help", arg: "" });
  });
  it("ignores plain text and unknown commands", () => {
    expect(parseCommand("hello")).toBeNull();
    expect(parseCommand("/unknown")).toBeNull();
    expect(parseCommand("say /bots please")).toBeNull();
  });
});

describe("keyboards", () => {
  it("linked keyboard offers bots/new/app", () => {
    const flat = mainKeyboard(true).inline_keyboard.flat();
    expect(flat.map((b) => b.callback_data).filter(Boolean)).toEqual(["bots", "new", "subscribe", "help"]);
    expect(flat[0].web_app?.url).toContain("telegram.ceyo.si");
  });
  it("bots keyboard marks current bot", () => {
    const kb = botsKeyboard([{ id: "1", name: "A" }, { id: "2", name: "B" }], "2");
    expect(kb.inline_keyboard[0][0].text).toContain("A");
    expect(kb.inline_keyboard[1][0].text).toContain("✅");
    expect(kb.inline_keyboard[1][0].callback_data).toBe("bot:2");
  });
});

describe("chunkText", () => {
  it("splits long text under the limit", () => {
    const chunks = chunkText("x".repeat(9000));
    expect(chunks.every((c) => c.length <= 4000)).toBe(true);
    expect(chunks.join("")).toBe("x".repeat(9000));
  });
});

describe("50-language /start by device language", () => {
  it("supports exactly 50 languages", () => {
    expect(BOT_LANGS).toHaveLength(50);
    expect(new Set(BOT_LANGS).size).toBe(50);
    for (const lang of BOT_LANGS) expect(welcomeText(false, undefined, lang)).toContain("Ceyo");
  });
  it("uses the device language and falls back to English", () => {
    expect(botLang("ar-EG")).toBe("ar");
    expect(botLang("es-419")).toBe("es");
    expect(botLang("pt-BR")).toBe("pt");
    expect(botLang("zh-Hans-CN")).toBe("zh");
    expect(botLang("no")).toBe("nb");
    expect(botLang("tl")).toBe("fil");
    expect(botLang("xx-YY")).toBe("en");
    expect(botLang(undefined)).toBe("en");
    expect(botLang(null)).toBe("en");
  });
  it("welcome differs by link state and language", () => {
    expect(welcomeText(true, "Nova")).toContain("Nova");
    expect(welcomeText(false)).toContain("<b>Welcome to Ceyo</b>");
    expect(welcomeText(false, undefined, "ar")).toContain("<b>أهلًا بيك في Ceyo</b>");
    expect(welcomeText(true, "Nova", "es")).toContain("<b>Bienvenido a Ceyo</b>");
    expect(helpText("en")).toContain("<b>How can I help?</b>");
    expect(mainKeyboard(true, "en").inline_keyboard.flat()[0].text).toContain("Open app");
    expect(mainKeyboard(true, "fr").inline_keyboard.flat()[0].text).toContain("Ouvrir");
  });
});
