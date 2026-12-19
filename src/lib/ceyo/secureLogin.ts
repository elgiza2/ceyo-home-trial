/** Secure-login routing: never collect passwords in chat. */
export const PERMANENT_PASSWORD_TITLE = "Ceyo permanent password";
export type SecureLoginMode = "add_login" | "permanent_password";
export type SecureLoginRoute = "connected_integration" | "linked_google" | "saved_vault_login" | "secure_box";
export function normalizeSite(raw: string): string {
  const s = String(raw || "").trim().toLowerCase();
  try { return new URL(/^https?:\/\//.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, ""); }
  catch { return s.replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, ""); }
}
export function siteMatches(site: string, candidate: string): boolean {
  const a = normalizeSite(site), b = normalizeSite(candidate);
  if (!a || !b) return false;
  const slug = (x: string) => x.replace(/\.(com|net|org|io|ai|si|app|co|dev|me)$/, "").replace(/[^a-z0-9]/g, "");
  return a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`) || slug(a) === slug(b);
}
/** Order matters: connected integration, then linked Google, then saved
 *  vault login — all sign in directly with no box and no email re-ask.
 *  Only when none exists does the secure box open. */
export function secureLoginRoute(input: {
  site: string; supportsGoogle?: boolean; googleLinked?: boolean;
  connectedApps?: string[]; savedLoginSites?: string[]; mode?: SecureLoginMode;
}): SecureLoginRoute {
  if (input.mode === "permanent_password") return "secure_box";
  if ((input.connectedApps || []).some((a) => siteMatches(input.site, a))) return "connected_integration";
  if (input.googleLinked && (input.supportsGoogle || siteMatches(input.site, "google.com"))) return "linked_google";
  if ((input.savedLoginSites || []).some((a) => siteMatches(input.site, a))) return "saved_vault_login";
  return "secure_box";
}
export function secureLoginInstruction(route: SecureLoginRoute, site: string): string {
  switch (route) {
    case "connected_integration": return `Already connected to ${site}. Sign in / act directly through the connected integration. Do not ask for email or password and do not open a secure box.`;
    case "linked_google": return `Google account is already linked. Sign in directly with Continue with Google on ${site}. Do not ask for email or password and do not open a secure box.`;
    case "saved_vault_login": return `A saved vault login exists for ${site}. Sign in directly: browser fill_vault for username and password fields (server-side, secret never shown to you). Do not ask for email or password. If it fails, try Continue with Google / connected integration / password reset via connected email, then report honestly what happened.`;
    default: return `Secure account box shown in chat for ${site}. Stop and wait; the user enters the account there (never in chat). When the app confirms it was saved, sign in with browser fill_vault and continue. If sign-in fails, try alternatives (Google, connected integration, reset via connected email) and report honestly — never claim success you did not verify.`;
  }
}
