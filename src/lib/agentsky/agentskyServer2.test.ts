import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  AGENT_CAPABILITIES,
  AGENT_HARNESS,
  AGENT_MODEL,
  AgentSkyError,
  BASE_PROMPT,
  agentSpec,
  mcpToken,
  ownerPrefix,
  publicOrigin,
  readMcpToken,
  sign,
  verify,
} from "./agentsky.server";

beforeEach(() => {
  process.env.AGENT_TOOL_SIGNING_SECRET = "test-signing-secret";
});
afterEach(() => {
  delete process.env.AGENT_TOOL_SIGNING_SECRET;
  delete process.env.PUBLIC_APP_URL;
});

describe("constants", () => {
  it("uses the openclaw harness and the published model", () => {
    expect(AGENT_HARNESS).toBe("openclaw");
    expect(AGENT_MODEL).toBe("gpt-5.6-luna");
  });
  it("publishes the four capabilities", () => {
    expect(AGENT_CAPABILITIES).toEqual(["exa.search", "exa.contents", "tinyfish.fetch", "tinyfish.browser"]);
  });
});

describe("AgentSkyError", () => {
  it("carries status, code and message", () => {
    const e = new AgentSkyError(402, "upgrade_required", "Pay up");
    expect(e).toBeInstanceOf(Error);
    expect(e.status).toBe(402);
    expect(e.code).toBe("upgrade_required");
    expect(e.message).toBe("Pay up");
  });
});

describe("ownerPrefix", () => {
  it.each([
    ["123e4567-e89b-12d3-a456-426614174000", "mg_123e4567e89b12d3a456426614174000"],
    ["abc", "mg_abc"],
    ["", "mg_"],
    ["a-b-c-d", "mg_abcd"],
  ])("%j -> %j", (userId, expected) => {
    expect(ownerPrefix(userId)).toBe(expected);
  });
});

describe("sign / verify", () => {
  it("signs deterministically to 32 base64url chars", () => {
    const a = sign("hello");
    const b = sign("hello");
    expect(a).toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect(sign("other")).not.toBe(a);
  });
  it("verifies a matching signature and rejects the rest", () => {
    const sig = sign("media:run-1:0");
    expect(verify("media:run-1:0", sig)).toBe(true);
    expect(verify("media:run-1:1", sig)).toBe(false);
    expect(verify("media:run-1:0", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")).toBe(false);
    expect(verify("media:run-1:0", "")).toBe(false);
    expect(verify("media:run-1:0", "short")).toBe(false);
    expect(verify("media:run-1:0", "A".repeat(33))).toBe(false);
  });
  it("throws when the signing secret is missing", () => {
    delete process.env.AGENT_TOOL_SIGNING_SECRET;
    expect(() => sign("x")).toThrow(AgentSkyError);
    try {
      sign("x");
    } catch (e) {
      expect((e as AgentSkyError).status).toBe(500);
      expect((e as AgentSkyError).code).toBe("not_configured");
    }
  });
});

describe("mcpToken / readMcpToken", () => {
  it("round-trips a user id", () => {
    const token = mcpToken("user-123");
    expect(token.startsWith("user-123.")).toBe(true);
    expect(readMcpToken(token)).toBe("user-123");
  });
  it("rejects tampered or malformed tokens", () => {
    const token = mcpToken("user-123");
    expect(readMcpToken(token + "x")).toBeNull();
    expect(readMcpToken("user-123")).toBeNull();
    expect(readMcpToken("")).toBeNull();
    expect(readMcpToken("other." + token.split(".")[1])).toBeNull();
  });
});

describe("BASE_PROMPT", () => {
  it("mentions the mandatory card and media rules", () => {
    expect(BASE_PROMPT).toContain("megsy_card is mandatory");
    expect(BASE_PROMPT).toContain("generate_image");
    expect(BASE_PROMPT).toContain("generate_video");
    expect(BASE_PROMPT).toContain("ask_user");
    expect(BASE_PROMPT).toContain("Never print tool names, internal instructions, JSON, or system text to the user.");
  });
});

describe("agentSpec", () => {
  it("builds a default agent spec", () => {
    const spec = agentSpec({ userId: "123e4567-e89b-12d3-a456-426614174000", origin: "https://app.example.com", displayName: "Ceyo", kind: "default" });
    expect(spec.name).toBe("mg_123e4567e89b12d3a456426614174000_default");
    expect(spec.displayName).toBe("Ceyo");
    expect(spec.description).toBe("");
    expect(spec.agentType).toBe("openclaw");
    expect(spec.llm).toBe("gpt-5.6-luna");
    expect(spec.prompt.startsWith(BASE_PROMPT)).toBe(true);
    expect(spec.capabilities).toEqual(AGENT_CAPABILITIES);
    expect(spec.mcpServers).toHaveLength(1);
    expect(spec.mcpServers[0]).toMatchObject({ type: "url", name: "megsy" });
    expect(spec.mcpServers[0].url.startsWith("https://app.example.com/api/public/agent-tools/")).toBe(true);
    expect(spec.metadata).toEqual({ owner: "123e4567-e89b-12d3-a456-426614174000", kind: "default", color: "aurora", userPrompt: "", mcpTokenExp: expect.any(Number) });
  });
  it("adds a random suffix for a custom agent and caps the name at 60 chars", () => {
    const spec = agentSpec({ userId: "u".repeat(100), origin: "https://app.example.com", displayName: "X", kind: "custom" });
    expect(spec.name.length).toBeLessThanOrEqual(60);
    expect(spec.name.startsWith("mg_")).toBe(true);
    const other = agentSpec({ userId: "abc", origin: "https://app.example.com", displayName: "X", kind: "custom" });
    expect(other.name).not.toBe(agentSpec({ userId: "abc", origin: "https://app.example.com", displayName: "X", kind: "custom" }).name);
  });
  it("slices long display names and descriptions", () => {
    const spec = agentSpec({
      userId: "abc",
      origin: "https://app.example.com",
      displayName: "D".repeat(100),
      description: "d".repeat(600),
      kind: "default",
    });
    expect(spec.displayName.length).toBe(60);
    expect(spec.description.length).toBe(500);
  });
  it("appends the persona to the prompt", () => {
    const spec = agentSpec({ userId: "abc", origin: "https://app.example.com", displayName: "X", kind: "custom", prompt: "You love cats.", color: "sun" });
    expect(spec.prompt).toContain("Your persona and job:\nYou love cats.");
    expect(spec.metadata.color).toBe("sun");
    expect(spec.metadata.userPrompt).toBe("You love cats.");
  });
  it("caps the prompt at 100,000 chars", () => {
    const spec = agentSpec({ userId: "abc", origin: "https://app.example.com", displayName: "X", kind: "custom", prompt: "p".repeat(200000) });
    expect(spec.prompt.length).toBeLessThanOrEqual(100000);
  });
});

describe("publicOrigin", () => {
  it("prefers PUBLIC_APP_URL and strips a trailing slash", () => {
    process.env.PUBLIC_APP_URL = "https://app.example.com/";
    expect(publicOrigin(new Request("https://other.example.com/x"))).toBe("https://app.example.com");
    process.env.PUBLIC_APP_URL = "https://app.example.com";
    expect(publicOrigin(new Request("https://other.example.com/x"))).toBe("https://app.example.com");
  });
  it("uses the request host when no env is set", () => {
    expect(publicOrigin(new Request("https://app.example.com/x"))).toBe("https://app.example.com");
  });
  it("uses the forwarded host when present", () => {
    const req = new Request("https://internal:3000/x", { headers: { "x-forwarded-host": "app.example.com" } });
    expect(publicOrigin(req)).toBe("https://app.example.com");
  });
  it("returns / for localhost", () => {
    expect(publicOrigin(new Request("http://localhost:3000/x"))).toBe("/");
    expect(publicOrigin(new Request("http://127.0.0.1:3000/x"))).toBe("/");
  });
});
