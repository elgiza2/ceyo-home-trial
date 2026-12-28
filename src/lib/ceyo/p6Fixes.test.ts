import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
const read = (p: string) => readFileSync(p, "utf8");
describe("P6 reviewer fixes", () => {
  it("docs dark surface + nav spacing", () => {
    expect(read("src/styles/ceyo.css")).toContain(".ceyo-docs{background:#1c1c1e!important");
    expect(read("src/pages/docs/StaticDocsDoc.tsx")).toContain("ceyo-docs-nav");
  });
  it("mark_people_read migration drops overloads, definer, scoped", () => {
    const sql = read("supabase/migrations/20261228120000_p6_mark_people_read.sql");
    expect(sql).toContain("drop function if exists");
    expect(sql).toContain("security definer");
    expect(sql).toContain("user_id = auth.uid()");
    expect(sql).not.toMatch(/grant .* on public\.people_thread_members to (anon|authenticated)/);
  });
  it("group plain message: no web tools, exact reply", () => {
    const s = read("src/routes/api/people-bot.ts");
    expect(s).toContain('"web_search","news_search","read_url"');
    expect(s).toContain("reply with exactly that");
  });
  it("SOUL inline editor saves", () => {
    expect(read("src/pages/agent/hub/BotProfilePage.tsx")).toContain("bp-soul-editor");
    expect(read("src/pages/agent/AgentHubPage.tsx")).toContain("onSaveSoul");
  });
  it("initial session for sidebar on direct load", () => {
    expect(read("src/App.tsx")).toContain("supabase.auth.getSession()");
  });
  it("country l5e images filtered incl og", () => {
    expect(read("src/components/countries/serveCountry.server.ts")).toContain('!i.src.includes("__l5e/")');
    expect(read("src/components/countries/shared.ts")).toContain('find((i) => !i.src.includes("__l5e/"))');
  });
  it("checkout no stale quote / mixed discount", () => {
    const s = read("src/components/billing/CheckoutSheet.tsx");
    expect(s).toContain("const kashier = !androidBilling");
    expect(s).toContain('region === "EG" && quote?.currency !== "EGP"');
  });
  it("CSP allows cloudflare insights both places", () => {
    expect(read("src/server.ts")).toContain("static.cloudflareinsights.com");
    expect(read("vercel.json")).toContain("static.cloudflareinsights.com");
  });
  it("landing: subscribe buttons, ar pricing nav, blocking arabic font, refund kashier/hello", () => {
    const s = read("src/components/landing/buildLanding.ts");
    expect(s).toContain('choose: "Subscribe"');
    expect(read("src/components/landing/ceyo-landing.html")).not.toContain('media="print"');
    const r = read("src/content/refund-policy.md");
    expect(r).toContain("Kashier"); expect(r).toContain("hello@ceyo.si");
    expect(r).not.toContain("support@ceyo.si");
  });
});
