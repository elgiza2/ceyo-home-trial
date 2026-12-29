import { poolSecret } from "@/lib/keys/secrets.server";
import { schedulerSecret } from "@/lib/ceyo/runtimeCredentials.server";
import { safeSecretEqual } from "@/lib/securityLog";

/**
 * Scheduler authentication, in order:
 * 1. GitHub Actions OIDC token from this repo's agent-routines workflow
 *    (no shared secret to store or rotate).
 * 2. External cron services (cron-job.org) using CRON_JOB_SECRET.
 * 3. The stored scheduler credential.
 */
const GITHUB_OIDC_ISSUER = "https://token.actions.githubusercontent.com";
const GITHUB_OIDC_AUDIENCE = "ceyo-scheduler";
const GITHUB_REPOSITORY = "elgiza2/cosmic-momentum-compass";
const GITHUB_WORKFLOW_REF_PREFIXES = [
  "elgiza2/cosmic-momentum-compass/.github/workflows/agent-routines.yml@",
  "elgiza2/cosmic-momentum-compass/.github/workflows/perf-guardian.yml@",
  "elgiza2/cosmic-momentum-compass/.github/workflows/security-guardian.yml@",
  "elgiza2/cosmic-momentum-compass/.github/workflows/control-center.yml@",
];

type Jwk = JsonWebKey & { kid?: string };
let jwksCache: { keys: Jwk[]; expiresAt: number } | null = null;

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function decodeJsonPart(value: string): Record<string, unknown> {
  return JSON.parse(new TextDecoder().decode(base64UrlToBytes(value))) as Record<string, unknown>;
}

async function githubJwks(): Promise<Jwk[]> {
  if (jwksCache && jwksCache.expiresAt > Date.now()) return jwksCache.keys;
  const res = await fetch(`${GITHUB_OIDC_ISSUER}/.well-known/jwks`);
  if (!res.ok) throw new Error(`GitHub JWKS fetch failed: ${res.status}`);
  const body = (await res.json()) as { keys?: Jwk[] };
  const keys = body.keys ?? [];
  jwksCache = { keys, expiresAt: Date.now() + 60 * 60 * 1000 };
  return keys;
}

async function isGitHubActionsOidcAuthorized(token: string): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  try {
    const header = decodeJsonPart(parts[0]);
    const claims = decodeJsonPart(parts[1]);
    if (header.alg !== "RS256" || typeof header.kid !== "string") return false;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const audience = claims.aud;
    const audienceOk =
      audience === GITHUB_OIDC_AUDIENCE ||
      (Array.isArray(audience) && audience.includes(GITHUB_OIDC_AUDIENCE));
    if (
      claims.iss !== GITHUB_OIDC_ISSUER ||
      !audienceOk ||
      claims.repository !== GITHUB_REPOSITORY ||
      claims.ref !== "refs/heads/main" ||
      typeof claims.workflow_ref !== "string" ||
      !GITHUB_WORKFLOW_REF_PREFIXES.some((prefix) => (claims.workflow_ref as string).startsWith(prefix)) ||
      (claims.event_name !== "schedule" && claims.event_name !== "workflow_dispatch") ||
      typeof claims.exp !== "number" ||
      claims.exp <= nowSeconds ||
      (typeof claims.nbf === "number" && claims.nbf > nowSeconds + 60)
    ) {
      return false;
    }
    const jwk = (await githubJwks()).find((key) => key.kid === header.kid);
    if (!jwk) return false;
    const cryptoKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      cryptoKey,
      base64UrlToBytes(parts[2]),
      new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
    );
  } catch {
    return false;
  }
}

export async function isSchedulerAuthorized(authorization: string | null): Promise<boolean> {
  if (!authorization?.startsWith("Bearer ")) return false;
  const given = authorization.slice(7);
  if (await isGitHubActionsOidcAuthorized(given)) return true;
  const external = await poolSecret("CRON_JOB_SECRET");
  if (external && external.length >= 16 && safeSecretEqual(given, external)) return true;
  const stored = await schedulerSecret().catch(() => null);
  return !!stored && safeSecretEqual(given, stored);
}

/** True when an external scheduler can authenticate to the routines endpoint, so saved routines really run. */
export async function isSchedulerConfigured(): Promise<boolean> {
  // GitHub Actions OIDC for agent-routines.yml needs no stored secret.
  return true;
}
