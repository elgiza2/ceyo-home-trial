import { describe, expect, it } from "vitest";
import {
  hasVerifiedMfaFactor,
  mfaChallengeRequired,
  tokenAal,
} from "../../supabase/functions/_shared/mfaGate";

const jwt = (claims: Record<string, unknown>) =>
  `h.${btoa(JSON.stringify(claims)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}.s`;

describe("edge mfaGate", () => {
  it("reads the aal claim (base64url, unpadded)", () => {
    expect(tokenAal(jwt({ aal: "aal2" }))).toBe("aal2");
    expect(tokenAal(jwt({ aal: "aal1" }))).toBe("aal1");
    expect(tokenAal(jwt({}))).toBeNull();
    expect(tokenAal("not-a-jwt")).toBeNull();
    expect(tokenAal("")).toBeNull();
  });

  it("requires aal2 only when a verified factor exists", () => {
    const withFactor = { factors: [{ status: "verified" }] };
    expect(hasVerifiedMfaFactor(withFactor)).toBe(true);
    expect(mfaChallengeRequired(withFactor, jwt({ aal: "aal1" }))).toBe(true);
    expect(mfaChallengeRequired(withFactor, jwt({ aal: "aal2" }))).toBe(false);
    expect(mfaChallengeRequired(withFactor, "garbage")).toBe(true);
    expect(mfaChallengeRequired({ factors: [{ status: "unverified" }] }, jwt({ aal: "aal1" }))).toBe(false);
    expect(mfaChallengeRequired({ factors: [] }, jwt({ aal: "aal1" }))).toBe(false);
    expect(mfaChallengeRequired(null, jwt({ aal: "aal1" }))).toBe(false);
  });
});
