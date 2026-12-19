import { describe, expect, it } from "vitest";
import { botWelcomeText, deterministicWelcomeId, groupWelcomeText, welcomeLanguage } from "./welcomeMessages";

describe("welcome messages", () => {
  it("bot welcome is short, named, in user language", () => {
    expect(botWelcomeText("Scout", "en")).toContain("Scout");
    expect(botWelcomeText("Scout", "ar")).toContain("أهلاً");
    expect(botWelcomeText("Scout", "en", "I research markets.")).toContain("research markets");
  });
  it("group welcome comes from the lead bot, one clean line", () => {
    const t = groupWelcomeText("Launch Team", "Ceyo", "en");
    expect(t).toContain("Launch Team"); expect(t).toContain("Ceyo"); expect(t).not.toContain("\n");
    expect(groupWelcomeText("فريق", "سيو", "ar")).toContain("المسؤول");
  });
  it("language resolves saved then system, Arabic only for ar", () => {
    expect(welcomeLanguage("ar-eg", "en")).toBe("ar");
    expect(welcomeLanguage("system", "ar-EG")).toBe("ar");
    expect(welcomeLanguage("fr", "ar")).toBe("en");
    expect(welcomeLanguage(null, "en-US")).toBe("en");
  });
  it("ids are deterministic per creation and distinct across bots/groups", () => {
    expect(deterministicWelcomeId("bot-welcome:1")).toBe(deterministicWelcomeId("bot-welcome:1"));
    expect(deterministicWelcomeId("bot-welcome:1")).not.toBe(deterministicWelcomeId("bot-welcome:2"));
    expect(deterministicWelcomeId("group-welcome:1")).toMatch(/^[0-9a-f-]{36}$/);
  });
});
