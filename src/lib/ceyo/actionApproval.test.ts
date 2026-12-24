import { describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  alwaysSites: [] as string[],
  inserted: [] as Record<string, unknown>[],
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    auth: { admin: { getUserById: async () => ({ data: { user: { app_metadata: { auto_approve_sites: state.alwaysSites } } } }) } },
    from: () => ({
      select: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({ data: [] }) }) }) }) }) }) }),
      insert: (row: Record<string, unknown>) => {
        state.inserted.push(row);
        return { select: () => ({ single: async () => ({ data: { id: "req-1" }, error: null }) }) };
      },
    }),
  },
}));

import { gateSiteAction, hostOf, isSiteActionSlug, SITE_ACTION_SLUGS } from "./actionApproval.server";
import { modelToolResult } from "./agentLoop.server";
import { isInteractiveHandoff } from "./taskOutcome";
import { stripLiveBrowserUrl } from "./chatHistory";

describe("site action approval gate", () => {
  it("creates one approval request and returns a card without the payload", async () => {
    state.alwaysSites = [];
    state.inserted = [];
    const out = await gateSiteAction({
      userId: "u1", conversationId: "c1", botId: "b1", kind: "http", host: "api.example.com",
      summary: "POST request to api.example.com",
      payload: { url: "https://api.example.com/x", method: "POST", headers: { Authorization: "Bearer secret" } },
    });
    const parsed = JSON.parse(out!);
    expect(parsed.widget).toBe("action_approval");
    expect(parsed.data.host).toBe("api.example.com");
    expect(out).not.toContain("secret");
    expect(state.inserted).toHaveLength(1);
    expect(state.inserted[0].tool_slug).toBe(SITE_ACTION_SLUGS.http);
    expect(isSiteActionSlug(String(state.inserted[0].tool_slug))).toBe(true);
  });
  it("runs immediately when the user set Always allow for this action type + site", async () => {
    state.alwaysSites = ["webhook:api.example.com"];
    const out = await gateSiteAction({
      userId: "u1", conversationId: "c1", kind: "webhook", host: "api.example.com",
      summary: "Send a webhook", payload: { url: "https://api.example.com/hook", payload: {} },
    });
    expect(out).toBeNull();
  });
  it("refuses without a conversation instead of executing card-less", async () => {
    state.alwaysSites = [];
    const out = await gateSiteAction({
      userId: "u1", conversationId: null, kind: "browser", host: "shop.example.com",
      summary: "Browser action", payload: { action: "click", selector: "#buy" },
    });
    const parsed = JSON.parse(out!);
    expect(parsed.executed).toBe(false);
    expect(parsed.instruction).toMatch(/Ceyo app/);
  });
  it("derives hosts only from public URLs", () => {
    expect(hostOf("https://Shop.Example.com/cart")).toBe("shop.example.com");
    expect(hostOf("http://127.0.0.1/admin")).toBeNull();
  });
});

describe("secrets stay out of the model's tool results", () => {
  const handoff = JSON.stringify({
    type: "ceyo.widget", widget: "browser_handoff", handoff: "ceyo.browser_login",
    data: { url: "https://live.example/session/secret", site: "https://site.example", reason: "sign in" },
    instruction: "wait",
  });
  it("strips the live URL from the model-bound copy, keeps the site", () => {
    const out = modelToolResult("browser", handoff);
    expect(out).not.toContain("live.example");
    expect(out).toContain("site.example");
  });
  it("strips the live URL from interrupted-run resumes", () => {
    expect(stripLiveBrowserUrl(handoff)).not.toContain("live.example");
    expect(stripLiveBrowserUrl("plain result")).toBe("plain result");
  });
  it("approval cards pause the turn and reach the model as a wait instruction", () => {
    const card = JSON.stringify({ type: "ceyo.widget", widget: "action_approval", data: { id: "r1", host: "x.example" }, instruction: "wait" });
    expect(isInteractiveHandoff("browser", "ok", card)).toBe(true);
    expect(isInteractiveHandoff("http_request", "ok", card)).toBe(true);
    expect(isInteractiveHandoff("dispatch_webhook", "ok", card)).toBe(true);
    expect(isInteractiveHandoff("browser", "error", card)).toBe(false);
    expect(modelToolResult("http_request", card)).not.toContain("r1");
  });
});
