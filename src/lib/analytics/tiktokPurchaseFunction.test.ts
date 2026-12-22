import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Static guards for the tiktok-purchase Edge Function (Deno code, not
 * importable by vitest): it must stay authenticated and fail closed,
 * with identity taken from the verified user, never the request body.
 */
const source = readFileSync(
  join(process.cwd(), "supabase/functions/tiktok-purchase/index.ts"),
  "utf8",
);

describe("tiktok-purchase edge function auth", () => {
  it("verifies a real signed-in user before sending anything", () => {
    expect(source).toContain("admin.auth.getUser(token)");
    expect(source).toContain("mfaChallengeRequired(data.user, token)");
    expect(source).toContain('reason: "unauthorized" }, 401');
    expect(source).toContain('reason: "auth_not_configured" }, 503');
    // Auth check runs before the TikTok token is even read.
    expect(source.indexOf("requireUser(request)")).toBeLessThan(
      source.indexOf("TIKTOK_EVENTS_ACCESS_TOKEN"),
    );
  });

  it("takes identity from the verified user, not the request body", () => {
    expect(source).toContain("sha256(user.email)");
    expect(source).toContain("sha256(user.id)");
    expect(source).not.toMatch(/data\.(email|phone|externalId|testEventCode)/);
  });

  it("rejects unknown events instead of defaulting them to a purchase", () => {
    expect(source).toContain('reason: "invalid_event" }, 400');
    expect(source).not.toContain('"CompleteRegistration",\n]);');
    expect(source).not.toContain('"AddToCart"');
  });
});
