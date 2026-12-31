import { describe, expect, it } from "vitest";
import { footerPanels } from "./footerPanels";
import { COUNTRY_PAGES } from "./list";
import { TOOLS } from "@/components/compare/tools";

describe("footerPanels", () => {
  it("renders three panels by default (world, compare, no languages)", () => {
    const out = footerPanels({});
    expect(out).toContain("Ceyo around the world");
    expect(out).toContain("Comparisons");
    expect(out).not.toContain("Languages</b>");
    expect(out).toContain("<details");
  });
  it("links only real-market country pages with their flags", () => {
    const out = footerPanels({});
    expect(out.match(/\/countries\//g)?.length).toBe(22);
    expect(out.match(/\/countries\//g)?.length).toBeLessThan(COUNTRY_PAGES.length);
    expect(out).toContain("/countries/egypt");
    expect(out).not.toContain("/countries/japan");
    expect(out).toContain("flagcdn.com/w40/eg.png");
    expect(out).toContain("Egypt");
  });
  it("links every comparison page", () => {
    const out = footerPanels({});
    expect(out.match(/\/compare\//g)?.length).toBe(TOOLS.length);
    expect(out).toContain("Ceyo vs ChatGPT");
    expect(out).toContain("/compare/chatgpt");
  });
  it("marks the current country with aria-current", () => {
    const out = footerPanels({ current: "eg" });
    expect(out).toContain('href="/countries/egypt" aria-current="page"');
    expect(out).not.toContain('href="/countries/france" aria-current="page"');
  });
  it("adds a languages panel when langs are given", () => {
    const out = footerPanels({ langs: [{ path: "/ar", label: "العربية" }, { path: "/es", label: "Español" }] });
    expect(out).toContain("Languages");
    expect(out).toContain('href="/ar">العربية</a>');
    expect(out).toContain('href="/es">Español</a>');
  });
  it("uses custom labels", () => {
    const out = footerPanels({ labels: { world: "World", compare: "Vs", languages: "Langs" }, langs: [{ path: "/en", label: "English" }] });
    expect(out).toContain(">World<");
    expect(out).toContain(">Vs<");
    expect(out).toContain(">Langs<");
  });
  it("shows the counts in each panel summary", () => {
    const out = footerPanels({ langs: [{ path: "/en", label: "English" }] });
    expect(out).toContain("<small>22</small>");
    expect(out).toContain(`<small>${TOOLS.length}</small>`);
    expect(out).toContain("<small>1</small>");
  });
  it("escapes labels", () => {
    const out = footerPanels({ labels: { world: "<b>&</b>" } });
    expect(out).toContain("&lt;b&gt;&amp;&lt;/b&gt;");
    expect(out).not.toContain("<b>&</b>");
  });
  it("links the guides panel and all 20 SEO topic pages", () => {
    const out = footerPanels({});
    expect(out).toContain('href="/guides"');
    expect(out).toContain("Use cases");
    for (const slug of ["personal-ai-assistant","ai-research-assistant","autonomous-ai-agents-for-projects","ai-agents-for-business","telegram-ai-bot-team","ai-bot-team","ai-agents-for-freelancers","ai-agents-for-founders","ai-project-assistant","ai-automation-assistant","chatgpt-alternative-for-whole-projects","manus-alternative-for-ongoing-projects","openclaw-alternative","always-on-ai-agent","agentic-ai","ai-digital-employee","browser-ai-agent","ai-agent-with-memory","telegram-ai-assistant","ai-agents-2027"])
      expect(out).toContain(`href="/${slug}"`);
    expect(out).toContain("<small>20</small>");
  });
  it("includes the panel CSS", () => {
    expect(footerPanels({})).toContain("<style>");
    expect(footerPanels({})).toContain(".fpw");
  });
});
