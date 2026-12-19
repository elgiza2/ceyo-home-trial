import { describe, expect, it } from "vitest";
import { buildTranscript } from "./transcript";
import { modelToolResult } from "@/lib/ceyo/agentLoop.server";
import { stripLiveBrowserUrl } from "@/lib/ceyo/chatHistory";

const computerResult = (site: string) => JSON.stringify({
  type: "ceyo.widget", widget: "computer",
  data: { cardId: "computer:sess1", url: "https://live.example/secret", site, status: "live" },
  result: { ok: true }, instruction: "card shown",
});
const ev = (id: string, result: string) => ({ type: "agent.tool_result", id, part: { type: "tool_result", call_id: id, tool_name: "browser", status: "ok", result } }) as never;

describe("computer card", () => {
  it("renders in chat and updates in place on later navigations", () => {
    const turns = buildTranscript([ev("c1", computerResult("https://ceyo.si")), ev("c2", computerResult("https://example.com"))], "ar", false);
    const cards = turns.flatMap((t) => (t.type === "agent" ? t.cards : []));
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ kind: "widget", name: "computer" });
    expect((cards[0] as { data: { site: string } }).data.site).toBe("https://example.com");
  });
  it("is live only while its turn runs, then collapses to done", () => {
    const live = buildTranscript([ev("c1", computerResult("https://ceyo.si"))], "ar", true);
    expect((live.flatMap((t) => t.type === "agent" ? t.cards : [])[0] as { data: { status: string } }).data.status).toBe("live");
    const done = buildTranscript([ev("c1", computerResult("https://ceyo.si"))], "ar", false);
    expect((done.flatMap((t) => t.type === "agent" ? t.cards : [])[0] as { data: { status: string } }).data.status).toBe("done");
  });
  it("never leaks the live session URL to the model or resumed history", () => {
    expect(modelToolResult("browser", computerResult("https://ceyo.si"))).not.toContain("live.example");
    expect(stripLiveBrowserUrl(computerResult("https://ceyo.si"))).not.toContain("live.example");
  });
});
