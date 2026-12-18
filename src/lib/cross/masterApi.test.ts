import { describe, expect, it } from "vitest";
import { masterKeyMatches, masterToolsUsed, parseMasterRequest } from "./masterApi";

const KEY = "k".repeat(48);

describe("masterKeyMatches", () => {
  it("accepts only the exact configured key", () => {
    expect(masterKeyMatches(KEY, KEY)).toBe(true);
    expect(masterKeyMatches(KEY + "x", KEY)).toBe(false);
    expect(masterKeyMatches("", KEY)).toBe(false);
    expect(masterKeyMatches(KEY, "")).toBe(false);
  });
  it("rejects a weak configured key even when it matches (fail closed)", () => {
    expect(masterKeyMatches("short", "short")).toBe(false);
  });
});

describe("parseMasterRequest", () => {
  it("parses health and entitlement", () => {
    expect(parseMasterRequest({ action: "health" })).toEqual({ action: "health" });
    expect(parseMasterRequest({ action: "entitlement" })).toEqual({ action: "entitlement" });
    expect(parseMasterRequest({ action: "internal_api_key" })).toEqual({ action: "internal_api_key" });
  });
  it("parses a bounded agent turn", () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    expect(parseMasterRequest({ action: "agent", message: " hi ", conversationId: id, timeZone: "Africa/Cairo" }))
      .toEqual({ action: "agent", message: "hi", conversationId: id, timeZone: "Africa/Cairo" });
  });
  it("rejects unknown actions, empty/oversized messages and bad ids", () => {
    expect(parseMasterRequest({ action: "admin" })).toBeNull();
    expect(parseMasterRequest({ action: "agent", message: "  " })).toBeNull();
    expect(parseMasterRequest({ action: "agent", message: "x".repeat(8001) })).toBeNull();
    expect(parseMasterRequest({ action: "agent", message: "hi", conversationId: "nope" })).toBeNull();
    expect(parseMasterRequest(null)).toBeNull();
  });
});

describe("masterToolsUsed", () => {
  it("returns deduped tool names only", () => {
    expect(masterToolsUsed([
      { type: "agent.tool_result", part: { tool_name: "web_search", status: "ok", result: "secret-ish" } },
      { type: "agent.tool_result", part: { tool_name: "web_search", status: "ok" } },
      { type: "text", part: { tool_name: "ignored" } },
      { type: "agent.tool_result", part: { tool_name: "calculate", status: "ok" } },
    ])).toEqual(["web_search", "calculate"]);
  });
});
