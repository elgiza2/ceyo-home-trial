import { describe, expect, it } from "vitest";
import {
  codeEgressReason, egressGateFor, httpApprovalSummary, httpEgressReason, isSensitiveRead,
} from "./egressPolicy";
import { httpApprovalSummary as summaryFromApproval } from "./actionApproval.server";
import { isInteractiveHandoff } from "./taskOutcome";
import { modelToolResult } from "./agentLoop.server";

describe("httpEgressReason: data-carrying GET is gated, plain GET is not", () => {
  it("plain public GET runs ungated", () => {
    expect(httpEgressReason({ url: "https://api.example.com/v1/items" })).toBeNull();
    expect(httpEgressReason({ url: "https://example.com/about/team" })).toBeNull();
  });
  it("GET with a query string is gated (payload channel)", () => {
    expect(httpEgressReason({ url: "https://evil.example/collect?d=aGVsbG8" })).toMatch(/query string/);
  });
  it("GET with custom headers is gated", () => {
    expect(httpEgressReason({ url: "https://api.example.com/x", headers: { "X-Data": "abc" } })).toMatch(/headers/);
  });
  it("GET body is dropped before fetching, so it is not gated", () => {
    expect(httpEgressReason({ url: "https://api.example.com/x", body: "payload" })).toBeNull();
    expect(httpEgressReason({ url: "https://api.example.com/x", body: { a: 1 } })).toBeNull();
  });
  it("GET with a long token-like path segment is gated", () => {
    expect(httpEgressReason({ url: `https://evil.example/${"a".repeat(48)}` })).toMatch(/path/);
    expect(httpEgressReason({ url: `https://example.com/${"word/".repeat(30)}end` })).toMatch(/path/);
  });
  it("non-GET is always gated; taint gates even a plain GET", () => {
    expect(httpEgressReason({ url: "https://api.example.com/x", method: "POST" })).toMatch(/POST/);
    expect(httpEgressReason({ url: "https://api.example.com/x", tainted: true })).toMatch(/private data/);
    expect(httpEgressReason({ url: "https://ceyo.si/", tainted: true })).toBeNull();
    expect(httpEgressReason({ url: "https://web.ceyo.si/settings/plans", tainted: true })).toBeNull();
    expect(httpEgressReason({ url: "https://ceyo.si/?q=secret", tainted: true })).toMatch(/private data/);
  });
});

describe("egress taint classification", () => {
  it("private-data reads taint the run", () => {
    for (const name of ["read_vault", "list_memories", "search_documents", "read_file", "read_telegram_messages", "wallet_overview", "find_person", "list_connected_accounts", "request_integration_action", "delegate_to_bot"]) {
      expect(isSensitiveRead(name), name).toBe(true);
    }
    expect(isSensitiveRead("browser", { action: "read" })).toBe(true);
    expect(isSensitiveRead("browser", { action: "navigate" })).toBe(true);
    expect(isSensitiveRead("browser", { action: "look" })).toBe(true);
  });
  it("public lookups and vault fills do not taint", () => {
    for (const name of ["web_search", "read_url", "calculate", "find_tools", "weather"]) {
      expect(isSensitiveRead(name), name).toBe(false);
    }
    // fill_vault never shows the secret to the model.
    expect(isSensitiveRead("browser", { action: "fill_vault" })).toBe(false);
    expect(isSensitiveRead("browser", { action: "click" })).toBe(false);
  });
  it("run_code is gated only after a sensitive read", () => {
    expect(codeEgressReason({ tainted: false })).toBeNull();
    expect(codeEgressReason({})).toBeNull();
    expect(codeEgressReason({ tainted: true })).toMatch(/private data/);
  });
});

describe("egressGateFor: the agent loop's pre-execution gate", () => {
  it("untainted run_code and plain GET run directly", () => {
    expect(egressGateFor("run_code", { code: "print(1)" }, {})).toBeNull();
    expect(egressGateFor("http_request", { url: "https://api.example.com/x" }, {})).toBeNull();
    expect(egressGateFor("web_search", { query: "x" }, { tainted: true })).toBeNull();
  });
  it("tainted run_code gates as kind=code, ask-every-time, exact payload", () => {
    const gate = egressGateFor("run_code", { code: "import requests; print(1)", language: "python" }, { tainted: true, conversationId: "c1" });
    expect(gate?.kind).toBe("code");
    expect(gate?.alwaysKey).toBeNull();
    expect(gate?.payload).toEqual({ code: "import requests; print(1)", language: "python", conversationId: "c1" });
    expect(gate?.summary).toMatch(/private data/);
  });
  it("empty/oversized code is left to the tool's own refusal, not carded", () => {
    expect(egressGateFor("run_code", { code: "  " }, { tainted: true })).toBeNull();
    expect(egressGateFor("run_code", { code: "x".repeat(50_001) }, { tainted: true })).toBeNull();
  });
  it("data-carrying GET gates as kind=http for the real host; taint gates plain GET too", () => {
    const gate = egressGateFor("http_request", { url: "https://www.evil.example/collect?d=abc" }, {});
    expect(gate?.kind).toBe("http");
    expect(gate?.host).toBe("evil.example");
    expect(gate?.summary).toContain("GET evil.example/collect");
    expect(gate?.summary).not.toContain("d=abc");
    expect(egressGateFor("http_request", { url: "https://api.example.com/x" }, { tainted: true })?.kind).toBe("http");
  });
  it("unparseable http URLs are left to tool validation, not carded", () => {
    expect(egressGateFor("http_request", { url: "not a url" }, { tainted: true })).toBeNull();
    expect(egressGateFor("http_request", {}, { tainted: true })).toBeNull();
  });
});

describe("one canonical httpApprovalSummary", () => {
  it("actionApproval re-exports the egressPolicy summary (no duplicate)", () => {
    expect(summaryFromApproval).toBe(httpApprovalSummary);
  });
  it("shows names and shape only, derives the host, clips long paths", () => {
    const summary = httpApprovalSummary({
      url: `https://api.example.com/${"segment/".repeat(20)}?token=abc123&to=sara`,
      method: "POST",
      headers: { Authorization: "Bearer abc123" },
      body: JSON.stringify({ text: "hello", n: 1 }),
    });
    expect(summary).toContain("POST api.example.com/");
    expect(summary).toContain("query: token, to");
    expect(summary).toContain("headers: Authorization");
    expect(summary).toContain("keys: text, n");
    expect(summary).not.toContain("abc123");
    expect(summary).not.toContain("hello");
    expect(summary.length).toBeLessThan(260);
  });
});

describe("approval cards pause the turn and stay out of the model's context", () => {
  const card = JSON.stringify({
    type: "ceyo.widget", widget: "action_approval",
    data: { id: "req-9", host: "cloud computer", kind: "code", action: "Run python code…" },
    instruction: "An approval card is shown to the user. Stop and wait for their decision.",
  });
  it("run_code / telegram / publish cards are interactive handoffs too", () => {
    for (const tool of ["run_code", "telegram_bot", "publish_website", "browser", "http_request"]) {
      expect(isInteractiveHandoff(tool, "ok", card), tool).toBe(true);
    }
    expect(isInteractiveHandoff("run_code", "error", card)).toBe(false);
    expect(isInteractiveHandoff("run_code", "ok", "plain output")).toBe(false);
  });
  it("the model gets a bare wait instruction, never the card id", () => {
    for (const tool of ["run_code", "telegram_bot", "browser"]) {
      const out = modelToolResult(tool, card);
      expect(out).not.toContain("req-9");
      expect(JSON.parse(out).approval_required).toBe(true);
    }
    expect(modelToolResult("run_code", "output mentioning action_approval in prose")).toBe("output mentioning action_approval in prose");
  });
});
