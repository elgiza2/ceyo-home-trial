/**
 * Server-side MFA gate for Edge Functions — same rule as
 * src/lib/api/mfaGate.ts (the app API routes). Edge Functions verify the
 * user token with auth.getUser but historically never checked the
 * assurance level, so a stolen password (aal1) could skip the browser
 * MFA challenge and reach media/agentsky/anything/subscription
 * endpoints directly. Every getUser call site must reject the token
 * when the account has a verified factor but the token is not aal2.
 * Deno-safe: no Node Buffer.
 */
export interface MfaFactorLike {
  status?: string;
}

export function hasVerifiedMfaFactor(
  user: { factors?: Array<MfaFactorLike> | null } | null | undefined,
): boolean {
  return (user?.factors ?? []).some((f) => f?.status === "verified");
}

/** The `aal` claim of a JWT, or null when unreadable. The token itself
 *  must already have been verified (e.g. via auth.getUser); this only
 *  reads the assurance level out of it. */
export function tokenAal(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = JSON.parse(atob(padded)) as { aal?: string };
    return typeof json.aal === "string" ? json.aal : null;
  } catch {
    return null;
  }
}

/** True when the account has a verified MFA factor but this token only
 *  proved the first factor (aal1, or an unreadable assurance level). */
export function mfaChallengeRequired(
  user: { factors?: Array<MfaFactorLike> | null } | null | undefined,
  token: string,
): boolean {
  if (!hasVerifiedMfaFactor(user)) return false;
  return tokenAal(token) !== "aal2";
}
