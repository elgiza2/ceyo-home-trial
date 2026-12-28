import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { compactMessages } from "./selfHealing";
import { normalizeChatHistory } from "./chatHistory";
const read = (p: string) => readFileSync(p, "utf8");
describe("P7 final fixes", () => {
  it("docs excluded from light override, dark forced", () => {
    const s = read("src/styles/ceyo-light.css");
    expect(s).toContain(":not(.ceyo-docs)");
    expect(s).toContain('html[data-theme="light"] .agent-hub.ceyo-page.ceyo-docs');
    expect(read("src/styles/agent-hub.css")).toContain('.agent-hub:not(.ceyo-docs)');
  });
  it("latest image survives compaction under tiny budget", () => {
    const img = "data:image/jpeg;base64," + "A".repeat(50000);
    const msgs: any[] = [
      { role: "system", content: "s" },
      { role: "user", content: "x".repeat(20000) },
      { role: "assistant", content: "y".repeat(20000) },
      { role: "user", content: [{ type: "text", text: "what is this" }, { type: "image_url", image_url: { url: img } }] },
    ];
    compactMessages(msgs, 12000, 2);
    expect(JSON.stringify(msgs)).toContain("data:image/jpeg;base64,AAAA");
  });
  it("image-only message reaches history as image_url", () => {
    const out = normalizeChatHistory([{ role: "user", content: "", created_at: "2026-12-28T00:00:00Z", metadata: { images: ["data:image/jpeg;base64,AAA"] } }]);
    expect(JSON.stringify(out)).toContain("image_url");
  });
  it("no substitute generation, PDF text inline", () => {
    expect(read("src/lib/ceyo/agentLoop.server.ts")).toContain("never generate a representative/substitute image");
    expect(read("src/pages/agent/hub/HubChat.tsx")).toContain("Document text:");
  });
  it("checkout remounts on region, kashier immediate", () => {
    const s = read("src/components/billing/CheckoutSheet.tsx");
    expect(s).toContain("<CheckoutBox key={region}");
    expect(s).toContain("kashier={androidBilling ? false : kashier}");
  });
  it("pro contrast + refund Kashier + footnote", () => {
    expect(read("src/styles/plans-paywall.css")).toContain('.ceyo-paywall[data-tier="pro"] .paywall-card .paywall-fine{color:#14240a');
    expect(read("src/lib/seo/refundPage.server.ts")).toContain("processed by Kashier");
    expect(read("src/components/landing/buildLanding.ts")).toContain("exact EGP amount shown before you pay");
  });
});
