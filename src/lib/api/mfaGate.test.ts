import { describe, expect, it } from "vitest";
import { hasVerifiedMfaFactor, mfaChallengeRequired, tokenAal } from "./mfaGate";

const jwt = (aal?: string) =>
  `h.${Buffer.from(JSON.stringify(aal ? { aal } : {})).toString("base64url")}.s`;
const withFactor = { factors: [{ status: "verified" }] };

describe("mfaChallengeRequired (API MFA gate)", () => {
  it("rejects an aal1 token when a verified factor exists", () => {
    expect(mfaChallengeRequired(withFactor, jwt("aal1"))).toBe(true);
  });
  it("accepts an aal2 token when a verified factor exists", () => {
    expect(mfaChallengeRequired(withFactor, jwt("aal2"))).toBe(false);
  });
  it("fails closed on a missing/unreadable assurance level", () => {
    expect(mfaChallengeRequired(withFactor, jwt())).toBe(true);
    expect(mfaChallengeRequired(withFactor, "not-a-jwt")).toBe(true);
    expect(mfaChallengeRequired(withFactor, "")).toBe(true);
  });
  it("does not gate accounts without a verified factor", () => {
    expect(mfaChallengeRequired({ factors: [{ status: "unverified" }] }, jwt("aal1"))).toBe(false);
    expect(mfaChallengeRequired({ factors: [] }, jwt("aal1"))).toBe(false);
    expect(mfaChallengeRequired({}, jwt("aal1"))).toBe(false);
    expect(mfaChallengeRequired(null, jwt("aal1"))).toBe(false);
    expect(mfaChallengeRequired(undefined, jwt("aal1"))).toBe(false);
  });
});

describe("tokenAal / hasVerifiedMfaFactor", () => {
  it("reads the aal claim", () => {
    expect(tokenAal(jwt("aal2"))).toBe("aal2");
    expect(tokenAal(jwt())).toBeNull();
    expect(tokenAal("garbage")).toBeNull();
  });
  it("detects verified factors only", () => {
    expect(hasVerifiedMfaFactor(withFactor)).toBe(true);
    expect(hasVerifiedMfaFactor({ factors: [{ status: "unverified" }] })).toBe(false);
    expect(hasVerifiedMfaFactor(null)).toBe(false);
  });
});
