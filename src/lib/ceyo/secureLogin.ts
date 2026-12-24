/** Secure-login routing: never collect passwords in chat. */
export const PERMANENT_PASSWORD_TITLE = "Ceyo permanent password";
export type SecureLoginMode = "add_login" | "permanent_password";
export type SecureLoginRoute = "connected_integration" | "linked_google" | "saved_vault_login" | "secure_box";
export function normalizeSite(raw: string): string {
  const s = String(raw || "").trim().toLowerCase();
  try { return new URL(/^https?:\/\//.test(s) ? s : `https://${s}`).hostname.replace(/^www\./, "").replace(/\.$/, ""); }
  catch { return s.replace(/^https?:\/\//, "").split("/")[0].replace(/^www\./, "").replace(/\.$/, ""); }
}

/**
 * Multi-label public suffixes (second-level registries and shared-hosting
 * suffixes where each subdomain is a different tenant). Without these,
 * "alice.github.io" and "bob.github.io" — or "shop.co.uk" and
 * "evil.co.uk" — would collapse to one registrable domain and a saved
 * password could be filled on a stranger's site. This is a curated subset
 * of the public suffix list covering common registries/hosts, not the full
 * PSL; unknown suffixes fall back to the last two labels, which fails
 * closed for credential release (no match) rather than open.
 */
const MULTI_LABEL_SUFFIXES = new Set([
  // Second-level registries
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "ltd.uk", "plc.uk", "net.uk",
  "com.eg", "net.eg", "org.eg", "gov.eg", "edu.eg", "com.sa", "net.sa", "org.sa",
  "com.ae", "net.ae", "org.ae", "co.ae", "com.qa", "com.kw", "com.bh", "com.om",
  "com.jo", "net.jo", "com.lb", "com.ps", "com.iq", "com.ly", "com.tn", "com.dz",
  "co.ma", "com.ma", "com.au", "net.au", "org.au", "co.nz", "org.nz", "net.nz",
  "co.za", "org.za", "com.br", "net.br", "org.br", "com.mx", "com.ar", "com.co",
  "com.pe", "com.ve", "com.cl", "co.in", "com.in", "net.in", "org.in", "ac.in",
  "com.pk", "com.bd", "com.np", "com.lk", "co.id", "com.my", "com.sg", "com.hk",
  "com.tw", "co.jp", "or.jp", "ne.jp", "ac.jp", "co.kr", "or.kr", "com.cn",
  "net.cn", "org.cn", "com.vn", "com.ph", "co.th", "com.tr", "com.ua", "com.ru",
  "co.il", "org.il", "com.pl", "com.es", "com.pt", "com.gr", "com.ro", "com.hu",
  "com.ng", "com.gh", "com.ke", "co.ke", "com.et", "com.tz",
  // Shared hosting: every subdomain is a different owner
  "github.io", "gitlab.io", "vercel.app", "netlify.app", "blogspot.com",
  "wordpress.com", "herokuapp.com", "firebaseapp.com", "web.app", "pages.dev",
  "workers.dev", "s3.amazonaws.com", "cloudfront.net", "azurewebsites.net",
  "appspot.com", "repl.co", "replit.dev", "glitch.me", "surge.sh", "onrender.com",
  "fly.dev", "railway.app", "deno.dev", "supabase.co", "lovable.app",
]);

const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * The registrable domain ("eTLD+1") of a host/URL, or null when the input
 * is not a real public domain: bare TLDs ("com"), single labels ("github"),
 * IP literals, localhost and malformed hosts all return null so credential
 * matching fails closed instead of guessing.
 */
export function registrableDomain(raw: string): string | null {
  const host = normalizeSite(raw);
  if (!host || host === "localhost" || host.endsWith(".localhost")) return null;
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":") || host.includes("_")) return null;
  const labels = host.split(".");
  if (labels.length < 2 || labels.some((l) => !HOST_LABEL.test(l))) return null;
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/.test(tld) && !tld.startsWith("xn--")) return null;
  // A bare public suffix ("co.uk", "github.io") is nobody's site.
  if (MULTI_LABEL_SUFFIXES.has(host)) return null;
  const lastTwo = labels.slice(-2).join(".");
  if (MULTI_LABEL_SUFFIXES.has(lastTwo)) {
    return labels.length >= 3 ? labels.slice(-3).join(".") : null;
  }
  return lastTwo;
}

/**
 * Strict credential-release match: both sides must be real domains with the
 * same registrable domain. Subdomains of the same site match
 * (accounts.google.com ↔ google.com); lookalikes, other TLDs, bare TLDs
 * and shared-hosting neighbours never do. This — never the model-supplied
 * site label — decides whether a saved secret may be filled on a page.
 */
export function strictDomainMatches(a: string, b: string): boolean {
  const ra = registrableDomain(a);
  const rb = registrableDomain(b);
  return ra !== null && ra === rb;
}

/**
 * Loose routing hint only (connected-app slugs like "github" vs a site):
 * decides which sign-in route to *try*, never whether a secret is released.
 * A bare TLD/suffix ("com", "co.uk") matches nothing, and two dotted hosts
 * must share a registrable domain — "example.com" no longer matches
 * "example.net" or "evil-example.com".
 */
export function siteMatches(site: string, candidate: string): boolean {
  const a = normalizeSite(site), b = normalizeSite(candidate);
  if (!a || !b) return false;
  if (strictDomainMatches(a, b)) return true;
  // App-slug form: one side is a single label naming the site's own label.
  const slugOf = (x: string) => registrableDomain(x)?.split(".")[0] ?? null;
  if (!a.includes(".") && a.length >= 3) return slugOf(b) === a.replace(/[^a-z0-9]/g, "");
  if (!b.includes(".") && b.length >= 3) return slugOf(a) === b.replace(/[^a-z0-9]/g, "");
  return false;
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
  // A saved login only counts when its stored site strictly matches: a
  // loose hint here would promise a direct sign-in fill_vault must refuse.
  if ((input.savedLoginSites || []).some((a) => strictDomainMatches(input.site, a))) return "saved_vault_login";
  return "secure_box";
}
export function secureLoginInstruction(route: SecureLoginRoute, site: string): string {
  switch (route) {
    case "connected_integration": return `Already connected to ${site}. Sign in / act directly through the connected integration. Do not ask for email or password and do not open a secure box.`;
    case "linked_google": return `Google account is already linked. Sign in directly with Continue with Google on ${site}. Do not ask for email or password and do not open a secure box.`;
    case "saved_vault_login": return `A saved vault login exists for ${site}. Sign in directly: browser fill_vault for username and password fields (server-side, secret never shown to you; the server verifies the actual page domain before filling). Do not ask for email or password. If it fails, try Continue with Google / connected integration / password reset via connected email, then report honestly what happened.`;
    default: return `Secure account box shown in chat for ${site}. Stop and wait; the user enters the account there (never in chat). When the app confirms it was saved, sign in with browser fill_vault and continue. If sign-in fails, try alternatives (Google, connected integration, reset via connected email) and report honestly — never claim success you did not verify.`;
  }
}
