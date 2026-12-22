import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getAuthenticatorAssuranceLevel: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { mfa: { getAuthenticatorAssuranceLevel: mocks.getAuthenticatorAssuranceLevel } } },
}));

import { getMfaRedirect } from "./mfa";

describe("getMfaRedirect", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects aal1 sessions with a verified factor to the challenge", async () => {
    mocks.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal2" }, error: null });
    await expect(getMfaRedirect("/settings")).resolves.toBe("/auth/mfa?redirect=%2Fsettings");
  });

  it("redirects when the assurance claim is missing entirely", async () => {
    mocks.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: null, nextLevel: "aal2" }, error: null });
    await expect(getMfaRedirect()).resolves.toBe("/auth/mfa");
  });

  it("allows aal2 sessions and accounts without a factor", async () => {
    mocks.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal2", nextLevel: "aal2" }, error: null });
    await expect(getMfaRedirect("/")).resolves.toBeNull();
    mocks.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" }, error: null });
    await expect(getMfaRedirect("/")).resolves.toBeNull();
  });

  it("fails open for the UI on error (server gate still rejects aal1)", async () => {
    mocks.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: null, error: new Error("down") });
    await expect(getMfaRedirect("/")).resolves.toBeNull();
  });
});
