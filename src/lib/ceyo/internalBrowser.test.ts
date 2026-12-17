import { describe, expect, it } from "vitest";
import {
  aiMayAct, browserReducer, handBackMessage, initialBrowserState,
  needsConfirmation, safeLiveUrl, siteLabel, stopMessage, takeoverMessage,
} from "./internalBrowser";

describe("internal browser control", () => {
  it("starts with the AI driving and the user able to take over", () => {
    const s = initialBrowserState("example.com", "Book a table");
    expect(s.mode).toBe("ai");
    expect(aiMayAct(s, "click")).toBe(true);
    const taken = browserReducer(s, { type: "takeover" });
    expect(taken.mode).toBe("user");
    expect(aiMayAct(taken, "click")).toBe(false);
  });
  it("hands control back and stops permanently", () => {
    const taken = browserReducer(initialBrowserState(), { type: "takeover" });
    expect(browserReducer(taken, { type: "hand_back" }).mode).toBe("ai");
    const stopped = browserReducer(taken, { type: "stop" });
    expect(browserReducer(stopped, { type: "takeover" }).mode).toBe("stopped");
    expect(aiMayAct(stopped, "read")).toBe(false);
  });
  it("observe consent only allows reading", () => {
    const s = { ...initialBrowserState(), consent: "observe" as const };
    expect(aiMayAct(s, "read")).toBe(true);
    expect(aiMayAct(s, "click")).toBe(false);
  });
  it("sensitive actions need confirmation", () => {
    expect(needsConfirmation("click", "Pay now")).toBe(true);
    expect(needsConfirmation("click", "Next page")).toBe(false);
  });
  it("only frames https live views from other origins", () => {
    expect(safeLiveUrl("https://live.example/x", "https://ceyo.si")).toBe("https://live.example/x");
    expect(safeLiveUrl("https://ceyo.si/x", "https://ceyo.si")).toBe("");
    expect(safeLiveUrl("http://live.example/x", "https://ceyo.si")).toBe("");
    expect(siteLabel("https://www.example.com/a")).toBe("www.example.com");
  });
  it("intervention messages tell the bot exactly what changed", () => {
    expect(takeoverMessage("example.com")).toContain("Stop acting");
    expect(handBackMessage("example.com")).toContain("continue the task");
    expect(stopMessage("")).toContain("Do not act");
  });
});
