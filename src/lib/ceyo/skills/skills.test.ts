import { readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SKILL_CATALOG, SKILL_COUNT, SKILL_CUSTOM_COUNT, SKILL_SYSTEM_COUNT, getSkill, searchSkills } from "./index";
import { loadSkill, loadSkillContent, skillChunk, SKILL_CHUNK_CHARS } from "./loader";
import { CEYO_PLAYBOOKS } from "./ceyoPlaybooks";
import { expandSkillQuery, LIBRARY_CATALOG, LIBRARY_SKILL_COUNT, getLibrarySkill, normalizeSkillId, searchLibrarySkills } from "./library";

/** Bundled skill library: 353 playbooks (301 custom + 52 system); 5 Muse-only ones skipped (see SKIPPED.md). */
describe("skill library catalogue", () => {
  it("holds 353 imported playbooks", () => {
    expect(SKILL_COUNT).toBe(353);
    expect(SKILL_CATALOG.length).toBe(353);
    expect(SKILL_CUSTOM_COUNT).toBe(301);
    expect(SKILL_SYSTEM_COUNT).toBe(52);
  });
  it("has unique ids and complete metadata on every entry", () => {
    const ids = SKILL_CATALOG.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SKILL_CATALOG) {
      expect(s.id.length).toBeGreaterThan(0);
      expect(s.name.length).toBeGreaterThan(0);
      expect(s.description.length).toBeGreaterThan(20);
      expect(s.keywords.length).toBeGreaterThan(0);
      expect(s.category.length).toBeGreaterThan(0);
      expect(s.file).toBe(`${s.id}.md`);
      expect(["custom", "system"]).toContain(s.source);
    }
  });
  it("does not contain the Muse-only skipped skills", () => {
    for (const id of ["muse-early-access", "muse-feedback", "muse_db", "share-ideas", "subscription-status"]) {
      expect(getSkill(id)).toBeUndefined();
    }
  });
  it("finds the right playbook for a task", () => {
    expect(searchSkills("book a flight").map((s) => s.id)).toContain("flight-booking");
    expect(searchSkills("android app").some((s) => s.id.startsWith("android"))).toBe(true);
    expect(searchSkills("edit a short video").map((s) => s.id)).toContain("herk-short-form-edit");
    expect(searchSkills("zxqv blorp wumpus").length).toBe(0);
  });
  it("looks a skill up by id", () => {
    expect(getSkill("flight-booking")?.name).toBeTruthy();
    expect(getSkill("no-such-skill")).toBeUndefined();
  });
});

describe("skill library loader", () => {
  it("loads a playbook's full text by id", async () => {
    const text = await loadSkillContent("flight-booking");
    expect(text).toBeTruthy();
    expect(text!.toLowerCase()).toContain("flight");
  });
  it("loads a herk-edit-kit playbook under its namespaced id", async () => {
    const loaded = await loadSkill("herk-short-form-edit");
    expect(loaded?.entry.source).toBe("custom");
    expect(loaded?.content.length).toBeGreaterThan(1000);
  });
  it("loads the longest playbook in full", async () => {
    const text = await loadSkillContent("claude-api");
    expect(text!.length).toBeGreaterThan(50000);
  });
  it("returns null for an unknown id", async () => {
    expect(await loadSkillContent("no-such-skill")).toBeNull();
    expect(await loadSkill("no-such-skill")).toBeNull();
  });
});

/** Ceyo's own original playbooks (content-ceyo/), merged over the generated catalogue. */
describe("ceyo original playbooks", () => {
  it("adds 20 originals on top of the 353 imported, with no id clash", () => {
    expect(CEYO_PLAYBOOKS.length).toBe(20);
    expect(LIBRARY_SKILL_COUNT).toBe(373);
    expect(LIBRARY_CATALOG.length).toBe(373);
    const ids = LIBRARY_CATALOG.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of CEYO_PLAYBOOKS) {
      expect(s.source).toBe("ceyo");
      expect(s.description.length).toBeGreaterThan(20);
      expect(s.keywords.length).toBeGreaterThan(0);
      expect(s.file).toBe(`${s.id}.md`);
      expect(getSkill(s.id)).toBeUndefined(); // not in the generated catalogue
      expect(getLibrarySkill(s.id)?.name).toBe(s.name);
    }
  });
  it("finds each new playbook by an English and an Arabic query", () => {
    const cases: Array<[string, string]> = [
      ["research report with sources", "ceyo-sourced-research-report"],
      ["تقرير بحث بالمصادر", "ceyo-sourced-research-report"],
      ["spreadsheet budget expenses", "ceyo-spreadsheets-budgets"],
      ["ميزانية مصاريف جدول", "ceyo-spreadsheets-budgets"],
      ["marketing plan launch", "ceyo-marketing-plan"],
      ["خطة تسويق محتوى", "ceyo-marketing-plan"],
      ["arabic copywriting ads", "ceyo-arabic-copywriting"],
      ["كتابة إعلان عربي", "ceyo-arabic-copywriting"],
      ["analyze pdf document file", "ceyo-file-analysis"],
      ["تحليل ملف مستند", "ceyo-file-analysis"],
      ["meeting agenda action items", "ceyo-meetings-followup"],
      ["اجتماع متابعة مهام", "ceyo-meetings-followup"],
      ["customer support complaint refund", "ceyo-customer-support"],
      ["خدمة عملاء شكوى", "ceyo-customer-support"],
      ["study exam revision quiz", "ceyo-study-coach"],
      ["مذاكرة امتحان دراسة", "ceyo-study-coach"],
      ["travel trip itinerary hotel", "ceyo-travel-planning"],
      ["سفر رحلة حجز", "ceyo-travel-planning"],
      ["health fitness workout sleep", "ceyo-health-fitness-basics"],
      ["صحة لياقة تمرين", "ceyo-health-fitness-basics"],
      ["video montage edit reel captions", "ceyo-video-montage-editing"],
      ["مونتاج فيديو ريلز", "ceyo-video-montage-editing"],
      ["generate image edit photo logo", "ceyo-images-generation-editing"],
      ["تعديل صورة لوجو شعار", "ceyo-images-generation-editing"],
      ["create file send download deliver", "ceyo-file-creation-delivery"],
      ["اعمل ملف ابعت تنزيل", "ceyo-file-creation-delivery"],
      ["programming code bug fix test build", "ceyo-programming-code"],
      ["برمجة كود سكربت اختبار", "ceyo-programming-code"],
      ["build app widget prototype interactive", "ceyo-apps-building"],
      ["بناء تطبيق ابلكيشن", "ceyo-apps-building"],
      ["website landing page publish site", "ceyo-websites-building-publishing"],
      ["بناء موقع نشر صفحة هبوط", "ceyo-websites-building-publishing"],
      ["long task computer background hours", "ceyo-long-running-computer-tasks"],
      ["شغل طويل كمبيوتر ساعات", "ceyo-long-running-computer-tasks"],
      ["reddit subreddit community research threads", "ceyo-reddit-research-community"],
      ["بحث ريديت ساب ريديت مجتمع", "ceyo-reddit-research-community"],
      ["x twitter post thread draft", "ceyo-x-research-posting"],
      ["نشر بوست تويتر ثريد اكس", "ceyo-x-research-posting"],
    ];
    for (const [query, id] of cases) {
      expect(searchLibrarySkills(query, 8).map((s) => s.id), query).toContain(id);
    }
  });
  it("loads every new playbook's full text", async () => {
    for (const s of CEYO_PLAYBOOKS) {
      const loaded = await loadSkill(s.id);
      expect(loaded?.entry.source, s.id).toBe("ceyo");
      expect(loaded!.content.length, s.id).toBeGreaterThan(800);
      expect(loaded!.content, s.id).toContain("# ");
    }
    const health = await loadSkillContent("ceyo-health-fitness-basics");
    expect(health!.toLowerCase()).toContain("not medical");
  });
});

describe("find_skills / load_skill gaps (round 2)", () => {
  it("every catalogue entry has a non-empty playbook file on disk", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const imported = new Set(readdirSync(path.join(here, "content")));
    const ceyo = new Set(readdirSync(path.join(here, "content-ceyo")));
    for (const s of SKILL_CATALOG) {
      expect(imported.has(s.file), s.id).toBe(true);
      expect(statSync(path.join(here, "content", s.file)).size, s.id).toBeGreaterThan(100);
    }
    for (const s of CEYO_PLAYBOOKS) {
      expect(ceyo.has(s.file), s.id).toBe(true);
      expect(statSync(path.join(here, "content-ceyo", s.file)).size, s.id).toBeGreaterThan(100);
    }
    // No orphan files the catalogue cannot reach either.
    expect(imported.size).toBe(SKILL_CATALOG.length);
    expect(ceyo.size).toBe(CEYO_PLAYBOOKS.length);
  });

  it("Arabic queries reach the imported English-indexed playbooks", () => {
    expect(searchLibrarySkills("احجز طيران", 8).map((s) => s.id)).toContain("flight-booking");
    expect(searchLibrarySkills("عدل فيديو قصير", 8).map((s) => s.id)).toContain("herk-short-form-edit");
    expect(searchLibrarySkills("حجز فندق للسفر", 8).map((s) => s.id)).toContain("hotel-booking");
    expect(expandSkillQuery("احجز طيران")).toContain("flight");
    expect(expandSkillQuery("book a flight")).toBe("book a flight");
  });

  it("Arabic orthography variants still match (ة/ه, إ/ا, diacritics)", () => {
    const plain = searchLibrarySkills("مذاكرة امتحان", 8).map((s) => s.id);
    const variant = searchLibrarySkills("مذاكره اِمتحان", 8).map((s) => s.id);
    expect(variant).toEqual(plain);
    expect(plain).toContain("ceyo-study-coach");
  });

  it("load_skill ids tolerate how the model retypes them", async () => {
    expect(normalizeSkillId("  `Flight_Booking.md` ")).toBe("flight-booking");
    for (const typed of ["flight-booking", "Flight Booking", "flight_booking", "flight-booking.md", "`flight-booking`"]) {
      expect(getLibrarySkill(typed)?.id, typed).toBe("flight-booking");
    }
    // Underscore ids keep working exactly, and by their hyphenated form.
    expect(getLibrarySkill("anatomy_reveal")?.id).toBe("anatomy_reveal");
    expect(getLibrarySkill("anatomy-reveal")?.id).toBe("anatomy_reveal");
    expect(getLibrarySkill("no such skill at all")).toBeUndefined();
    const loaded = await loadSkill("Flight Booking");
    expect(loaded?.entry.id).toBe("flight-booking");
    expect(loaded!.content.length).toBeGreaterThan(100);
  });

  it("long playbooks page through in full instead of truncating at 15k", async () => {
    const content = await loadSkillContent("claude-api");
    expect(content!.length).toBeGreaterThan(SKILL_CHUNK_CHARS * 3);
    const pages: string[] = [];
    let offset: number | null = 0;
    let guard = 0;
    while (offset !== null && guard++ < 50) {
      const chunk = skillChunk(content!, offset);
      expect(chunk.text.length).toBeLessThanOrEqual(SKILL_CHUNK_CHARS);
      expect(chunk.totalChars).toBe(content!.length);
      pages.push(chunk.text);
      offset = chunk.nextOffset;
    }
    expect(pages.length).toBeGreaterThan(3);
    expect(pages.join("")).toBe(content);
    // Short playbooks are a single page; out-of-range offsets clamp.
    expect(skillChunk("short")).toEqual({ text: "short", offset: 0, nextOffset: null, totalChars: 5 });
    expect(skillChunk("short", 999).text).toBe("");
    expect(skillChunk("short", -5).offset).toBe(0);
  });
});

describe("skill library live Dec 15 regressions", () => {
  it("SEO audit query finds and loads web_seo", async () => {
    expect(searchLibrarySkills("SEO audit website", 5).map((s) => s.id)).toContain("web_seo");
    const text = await loadSkillContent("web_seo");
    expect(text).toContain("Web SEO");
  });
  it("flight-booking loads (live load_skill failed for every id)", async () => {
    expect((await loadSkillContent("flight-booking"))?.length).toBeGreaterThan(100);
  });
});
