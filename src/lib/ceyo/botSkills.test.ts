import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { BOT_SKILLS, disabledTools, skillsOff } from "./botSkills";

/** Every real agent tool name, read from the files that define them. */
function definedTools(): Set<string> {
  const read = (name: string) => readFileSync(join(process.cwd(), "src/lib/ceyo", name), "utf8");
  const tools = new Set<string>();
  for (const file of ["agentLoop.server.ts", "catalogTools.server.ts", "extraTools.server.ts", "workspaceTools.server.ts", "apifyTools.server.ts"]) {
    const src = read(file);
    for (const m of src.matchAll(/\b(?:add|addComputerTool|simple)\(\s*"([a-z0-9_]+)"/g)) tools.add(m[1]);
    // agentLoop's always-on tools are a literal array before toolTimeoutMs.
    if (file === "agentLoop.server.ts") {
      for (const m of src.split("toolTimeoutMs")[0].matchAll(/name:\s*"([a-z0-9_]+)"/g)) tools.add(m[1]);
    }
  }
  for (const m of read("chatTurn.server.ts").matchAll(/tools\.push\(\{ name: "([a-z0-9_]+)"/g)) tools.add(m[1]);
  return tools;
}

describe("bot skills", () => {
  it("everything is on when nothing is switched off", () => { expect(disabledTools({}).size).toBe(0); expect(disabledTools(null).size).toBe(0); });
  it("switching off a skill removes only its tools", () => {
    const off = disabledTools({ skillsOff: ["video"] });
    expect(off.has("render_html_video")).toBe(true);
    expect(off.has("web_search")).toBe(false);
  });
  it("ignores unknown ids", () => { expect(skillsOff({ skillsOff: ["nope", "web"] })).toEqual(["web"]); });
  it("keeps the original nine skill ids working", () => {
    for (const id of ["web", "browser", "computer", "documents", "video", "routines", "memory", "apps", "calls"]) {
      expect(BOT_SKILLS.some((s) => s.id === id), id).toBe(true);
    }
  });
  it("has unique ids and complete labels on every group", () => {
    const ids = BOT_SKILLS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of BOT_SKILLS) {
      expect(s.name.length, s.id).toBeGreaterThan(0);
      expect(s.nameAr.length, s.id).toBeGreaterThan(0);
      expect(s.description.length, s.id).toBeGreaterThan(10);
      expect(s.tools.length, s.id).toBeGreaterThan(0);
    }
  });
  it("covers every defined agent tool exactly once", () => {
    const defined = definedTools();
    const covered = BOT_SKILLS.flatMap((s) => s.tools);
    expect(defined.size).toBeGreaterThan(100);
    expect([...defined].filter((t) => !covered.includes(t))).toEqual([]);
    expect(covered.filter((t) => !defined.has(t))).toEqual([]);
    expect(new Set(covered).size).toBe(covered.length);
  });
  it("skillsOff disables each new group exactly", () => {
    const cases: Record<string, string[]> = {
      images: ["generate_image", "qr_code", "mermaid_diagram"],
      cards: ["show_card", "ask_user"],
      research: ["deep_research", "arxiv_search", "pubmed_search"],
      "dev-lookup": ["github_repo", "npm_search", "dns_lookup"],
      everyday: ["weather", "prayer_times", "quran_ayah"],
      money: ["calculate", "exchange_rate", "wallet_propose_send"],
      "food-entertainment": ["recipe_search", "tv_show"],
      team: ["delegate_to_bot", "create_team", "list_my_bots"],
      people: ["find_person", "message_person"],
      telegram: ["host_telegram_bot", "read_telegram_messages"],
      websites: ["publish_website", "shorten_url"],
      automation: ["http_request", "dispatch_webhook", "apify_run"],
      planning: ["update_plan", "find_tools", "start_background_task"],
      "skill-library": ["find_skills", "load_skill"],
      vault: ["read_vault"],
      documents: ["search_documents", "read_file", "generate_pdf"],
      routines: ["routine_trigger_link", "create_routine"],
    };
    for (const [id, tools] of Object.entries(cases)) {
      const off = disabledTools({ skillsOff: [id] });
      for (const tool of tools) expect(off.has(tool), `${id} -> ${tool}`).toBe(true);
      const group = BOT_SKILLS.find((s) => s.id === id)!;
      expect(off.size, id).toBe(group.tools.length);
    }
    // Disabling one group never leaks into another.
    expect(disabledTools({ skillsOff: ["images"] }).has("show_card")).toBe(false);
    expect(disabledTools({ skillsOff: ["skill-library"] }).has("find_tools")).toBe(false);
  });
});
