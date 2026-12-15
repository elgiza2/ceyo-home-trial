import { describe, expect, it } from "vitest";
import { BOT_SKILLS, disabledTools, skillsOff, type BotSkillId } from "./botSkills";

describe("BOT_SKILLS", () => {
  it("has twenty-four skills with unique ids", () => {
    expect(BOT_SKILLS).toHaveLength(24);
    const ids = BOT_SKILLS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it.each([
    ["web", "Web search & reading"],
    ["browser", "Browser"],
    ["computer", "Cloud computer & code"],
    ["documents", "Documents & PDFs"],
    ["video", "Video & media"],
    ["routines", "Routines"],
    ["memory", "Memory"],
    ["apps", "Connected apps"],
    ["calls", "Calls"],
  ])("%s is %j", (id, name) => {
    const skill = BOT_SKILLS.find((s) => s.id === id);
    expect(skill?.name).toBe(name);
  });
  it("every skill has a name, Arabic name, description and at least one tool", () => {
    for (const skill of BOT_SKILLS) {
      expect(skill.name.length).toBeGreaterThan(0);
      expect(skill.nameAr.length).toBeGreaterThan(0);
      expect(skill.description.length).toBeGreaterThan(0);
      expect(skill.tools.length).toBeGreaterThan(0);
    }
  });
  it("the web skill covers search, feeds and archives", () => {
    const web = BOT_SKILLS.find((s) => s.id === "web");
    expect(web?.tools).toEqual(["web_search", "news_search", "read_url", "news_feed", "wikipedia", "web_archive", "hacker_news"]);
  });
  it("the video skill has eleven tools", () => {
    const video = BOT_SKILLS.find((s) => s.id === "video");
    expect(video?.tools).toHaveLength(11);
    expect(video?.tools).toContain("create_full_video");
  });
  it("the memory skill covers memory tools", () => {
    const memory = BOT_SKILLS.find((s) => s.id === "memory");
    expect(memory?.tools).toEqual(["remember", "forget", "list_memories"]);
  });
  it("every tool belongs to exactly one skill", () => {
    const all = BOT_SKILLS.flatMap((s) => s.tools);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("skillsOff", () => {
  it.each([null, undefined, {}, { skillsOff: undefined }, { skillsOff: null }, { skillsOff: [] }])(
    "returns [] for %j",
    (look) => {
      expect(skillsOff(look)).toEqual([]);
    },
  );
  it("keeps only known skill ids", () => {
    expect(skillsOff({ skillsOff: ["web"] })).toEqual(["web"]);
    expect(skillsOff({ skillsOff: ["web", "browser", "memory"] })).toEqual(["web", "browser", "memory"]);
    expect(skillsOff({ skillsOff: ["web", "unknown", "browser", ""] })).toEqual(["web", "browser"]);
  });
  it("drops non-string entries", () => {
    expect(skillsOff({ skillsOff: ["web", 42, null, undefined, {}] })).toEqual(["web"]);
  });
  it("keeps duplicates in input order", () => {
    expect(skillsOff({ skillsOff: ["web", "web"] })).toEqual(["web", "web"]);
  });
});

describe("disabledTools", () => {
  it("returns an empty set when nothing is off", () => {
    expect(disabledTools(null)).toEqual(new Set());
    expect(disabledTools({})).toEqual(new Set());
  });
  it("collects the tools of the disabled skills", () => {
    expect(disabledTools({ skillsOff: ["web"] })).toEqual(new Set(BOT_SKILLS.find((s) => s.id === "web")!.tools));
    expect(disabledTools({ skillsOff: ["browser", "memory"] })).toEqual(
      new Set(["browser", "remember", "forget", "list_memories"]),
    );
  });
  it("ignores unknown ids", () => {
    expect(disabledTools({ skillsOff: ["nope"] })).toEqual(new Set());
    expect(disabledTools({ skillsOff: ["web", "nope"] })).toEqual(new Set(BOT_SKILLS.find((s) => s.id === "web")!.tools));
  });
  it("unions every tool when all skills are off", () => {
    const all = BOT_SKILLS.flatMap((s) => s.tools);
    const off = disabledTools({ skillsOff: BOT_SKILLS.map((s) => s.id as BotSkillId) });
    expect([...off].sort()).toEqual([...all].sort());
  });
});
