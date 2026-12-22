/**
 * @doc Server-side MFA gate shared by every API auth path.
 *
 * The browser MFA challenge alone is not a gate: a stolen password must
 * not reach chat/computer/dev/mcp (or any other API route) by skipping
 * the UI with an aal1 token. Every server path that verifies a user
 * access token must reject it when the account has a verified MFA
 * factor but the token only proved the first factor.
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
 *  must already have been verified (e.g. via supabase.auth.getUser);
 *  this only reads the assurance level out of it. */
export function tokenAal(token: string): string | null {
  try {
    const payload = token.split(".")[1];
    if (!payload) return null;
    const json = JSON.parse(
      Buffer.from(payload.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"),
    ) as { aal?: string };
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
