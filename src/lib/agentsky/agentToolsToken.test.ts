import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mcpToken, mcpTokenWithExpiry, readMcpToken, sign } from "./agentsky.server";

beforeEach(() => {
  process.env.AGENT_TOOL_SIGNING_SECRET = "test-signing-secret";
  delete process.env.AGENT_TOOL_TOKEN_EPOCH;
  delete process.env.AGENT_TOOL_ALLOW_LEGACY_TOKENS;
  delete process.env.AGENT_TOOL_TOKEN_TTL_DAYS;
});
afterEach(() => {
  delete process.env.AGENT_TOOL_SIGNING_SECRET;
  delete process.env.AGENT_TOOL_TOKEN_EPOCH;
  delete process.env.AGENT_TOOL_ALLOW_LEGACY_TOKENS;
  delete process.env.AGENT_TOOL_TOKEN_TTL_DAYS;
});

describe("agent-tools token expiry/revocation", () => {
  it("mints a short-lived token that round-trips", () => {
    const now = Date.now();
    const { token, expiresAt } = mcpTokenWithExpiry("user-123", now);
    expect(expiresAt).toBeGreaterThan(now);
    expect(expiresAt - now).toBeLessThanOrEqual(7 * 24 * 60 * 60 * 1000 + 1000);
    expect(readMcpToken(token, now)).toBe("user-123");
  });

  it("rejects the token after expiry", () => {
    const now = Date.now();
    const { token, expiresAt } = mcpTokenWithExpiry("user-123", now);
    expect(readMcpToken(token, expiresAt + 1000)).toBeNull();
  });

  it("rejects tampered user/expiry and far-future expiry", () => {
    const now = Date.now();
    const token = mcpToken("user-123");
    const [, exp, sig] = token.split(".");
    expect(readMcpToken(`other.${exp}.${sig}`, now)).toBeNull();
    expect(readMcpToken(`user-123.${Number(exp) + 999999}.${sig}`, now)).toBeNull();
    const farExp = Math.floor(now / 1000) + 365 * 24 * 60 * 60;
    const farSig = sign(`mcp2:1:user-123:${farExp}`);
    expect(readMcpToken(`user-123.${farExp}.${farSig}`, now)).toBeNull();
  });

  it("epoch bump revokes every outstanding token", () => {
    const token = mcpToken("user-123");
    expect(readMcpToken(token)).toBe("user-123");
    process.env.AGENT_TOOL_TOKEN_EPOCH = "2";
    expect(readMcpToken(token)).toBeNull();
    expect(readMcpToken(mcpToken("user-123"))).toBe("user-123");
  });

  it("rejects legacy permanent tokens by default, allows only on explicit opt-in", () => {
    const legacy = `user-123.${sign("mcp:user-123")}`;
    expect(readMcpToken(legacy)).toBeNull();
    process.env.AGENT_TOOL_ALLOW_LEGACY_TOKENS = "1";
    expect(readMcpToken(legacy)).toBe("user-123");
  });
});
