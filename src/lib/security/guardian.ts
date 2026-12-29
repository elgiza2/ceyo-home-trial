/** Ceyo Security Guardian — pure logic (findings, scoring, secret scan, report).
 * Evidence only: secrets are never stored, only a masked fingerprint. */

export type Severity = "critical" | "high" | "medium" | "low" | "informational";

export type SecurityFinding = {
  id: string;
  category: string;
  component: string;
  severity: Severity;
  evidence: string;
  rootCause: string;
  impact: string;
  recommendation: string;
  status: "open" | "pending-approval" | "approved" | "rejected" | "fixed";
  firstDetected: string;
  lastVerified: string;
};

export type HeaderProbe = {
  name: string;
  url: string;
  status: number | null;
  headers: Record<string, string>;
  error: string | null;
};

export type AccessProbe = {
  name: string;
  url: string;
  status: number | null;
  /** True when the response body matched a sensitive marker (body never stored). */
  sensitiveMarker: boolean;
  error: string | null;
};

export type RlsProbe = {
  table: string;
  /** Rows readable with the anonymous/publishable key. null = not measured. */
  anonRows: number | null;
  error: string | null;
};

export type SecurityMetrics = {
  headers: HeaderProbe[];
  access: AccessProbe[];
  rls: RlsProbe[];
  corsWildcardWithCredentials: boolean | null;
  httpRedirectsToHttps: boolean | null;
  apiCacheControl: string | null;
  secretFindings: SecurityFinding[];
  measuredAt: string;
};

export function cairoParts(date = new Date()): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) % 24 };
}

/** Next 04:00 Africa/Cairo as an ISO instant (searches forward hour by hour). */
export function nextRunAt(from = new Date()): string {
  const start = new Date(from.getTime());
  start.setUTCMinutes(0, 0, 0);
  for (let h = 1; h <= 49; h++) {
    const candidate = new Date(start.getTime() + h * 3600_000);
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hour12: false,
    }).formatToParts(candidate);
    const hour = Number(parts.find((p) => p.type === "hour")?.value) % 24;
    const minute = Number(parts.find((p) => p.type === "minute")?.value);
    if (hour === 4 && minute === 0) return candidate.toISOString();
  }
  return new Date(from.getTime() + 86400_000).toISOString();
}

/** Non-reversible masked fingerprint; never contains the secret itself. */
export function fingerprint(value: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fp:${(hash >>> 0).toString(16).padStart(8, "0")}:len${value.length}`;
}

const SECRET_PATTERNS: { name: string; re: RegExp; severity: Severity }[] = [
  { name: "private key block", re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, severity: "critical" },
  { name: "Stripe live secret key", re: /\b[rs]k_live_[A-Za-z0-9]{16,}\b/, severity: "critical" },
  { name: "AWS access key id", re: /\bAKIA[0-9A-Z]{16}\b/, severity: "high" },
  { name: "GitHub token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/, severity: "critical" },
  { name: "Slack token", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/, severity: "high" },
  { name: "OpenAI-style secret key", re: /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/, severity: "high" },
];

/** Scan public text for leaked secrets. Publishable/anon JWTs are expected in
 * the browser; a JWT whose payload role is service_role is critical. */
export function scanForSecrets(text: string, source: string, today: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [];
  const add = (name: string, severity: Severity, matched: string) =>
    findings.push({
      id: `secret:${source}:${name}:${fingerprint(matched)}`,
      category: "Secrets exposure",
      component: source,
      severity,
      evidence: `${name} pattern present in public response (${fingerprint(matched)}); value not stored`,
      rootCause: "A server credential reached a publicly served asset",
      impact: "Anyone can extract and reuse the credential",
      recommendation: "Rotate the credential immediately, remove it from public assets, keep it server-only",
      status: "pending-approval",
      firstDetected: today,
      lastVerified: today,
    });
  for (const { name, re, severity } of SECRET_PATTERNS) {
    const match = text.match(re);
    if (match) add(name, severity, match[0]);
  }
  for (const match of text.matchAll(/\beyJ[A-Za-z0-9_-]+\.([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]+\b/g)) {
    try {
      const payload = JSON.parse(
        atob(match[1].replace(/-/g, "+").replace(/_/g, "/")),
      ) as { role?: string };
      if (payload.role === "service_role") add("Supabase service_role JWT", "critical", match[0]);
    } catch {
      // Not a decodable JWT payload; ignore.
    }
  }
  return findings;
}

const REQUIRED_HEADERS: { key: string; label: string; severity: Severity }[] = [
  { key: "strict-transport-security", label: "HSTS", severity: "medium" },
  { key: "content-security-policy", label: "Content-Security-Policy", severity: "medium" },
  { key: "x-content-type-options", label: "X-Content-Type-Options", severity: "low" },
  { key: "referrer-policy", label: "Referrer-Policy", severity: "low" },
  { key: "permissions-policy", label: "Permissions-Policy", severity: "low" },
];

export function buildFindings(m: SecurityMetrics, today: string): SecurityFinding[] {
  const findings: SecurityFinding[] = [...m.secretFindings];
  const add = (f: Omit<SecurityFinding, "firstDetected" | "lastVerified" | "status"> & { status?: SecurityFinding["status"] }) =>
    findings.push({ status: "open", firstDetected: today, lastVerified: today, ...f });

  for (const probe of m.headers) {
    if (probe.error || probe.status == null) {
      add({
        id: `headers-unreachable:${probe.url}`,
        category: "Infrastructure",
        component: probe.url,
        severity: "high",
        evidence: probe.error ?? "no response",
        rootCause: "Surface unreachable during the audit, headers unverified",
        impact: "Security posture of this surface is unknown",
        recommendation: "Restore the surface, then re-run the audit",
        status: "pending-approval",
      });
      continue;
    }
    for (const { key, label, severity } of REQUIRED_HEADERS) {
      if (!probe.headers[key]) {
        add({
          id: `missing-header:${probe.url}:${key}`,
          category: "Security headers",
          component: probe.url,
          severity,
          evidence: `${label} header absent on HTTP ${probe.status} response`,
          rootCause: "Edge/origin response does not set the header",
          impact: "Weaker browser-side protection (clickjacking, MIME sniffing, downgrade or XSS surface)",
          recommendation: `Set ${label} at the edge (Cloudflare Worker / vercel.json) and re-run`,
        });
      }
    }
    const csp = probe.headers["content-security-policy"] ?? "";
    if (csp && !/frame-ancestors/.test(csp) && !probe.headers["x-frame-options"]) {
      add({
        id: `clickjacking:${probe.url}`,
        category: "Security headers",
        component: probe.url,
        severity: "medium",
        evidence: "CSP has no frame-ancestors and no X-Frame-Options header",
        rootCause: "Framing policy not declared",
        impact: "Pages can be framed by other sites (clickjacking)",
        recommendation: "Add frame-ancestors to the CSP or set X-Frame-Options",
      });
    }
  }

  for (const probe of m.access) {
    if (probe.sensitiveMarker) {
      add({
        id: `exposed-file:${probe.url}`,
        category: "Sensitive exposure",
        component: probe.url,
        severity: "critical",
        evidence: `HTTP ${probe.status} with sensitive content markers (body not stored)`,
        rootCause: "Sensitive file is publicly served",
        impact: "Credentials or repository internals are downloadable by anyone",
        recommendation: "Block the path at the edge, rotate anything it contained, re-run",
        status: "pending-approval",
      });
    } else if (probe.name.startsWith("api:") && probe.status != null && probe.status < 400) {
      add({
        id: `unauth-api:${probe.url}`,
        category: "Authentication",
        component: probe.url,
        severity: "high",
        evidence: `Unauthenticated request returned HTTP ${probe.status} (expected 401/403)`,
        rootCause: "Endpoint does not reject anonymous callers",
        impact: "Anonymous access to a protected operation",
        recommendation: "Require authentication/owner check before any work in this handler",
        status: "pending-approval",
      });
    }
  }

  for (const probe of m.rls) {
    if (probe.anonRows != null && probe.anonRows > 0) {
      add({
        id: `rls-anon-read:${probe.table}`,
        category: "Database / RLS",
        component: `public.${probe.table}`,
        severity: probe.table.includes("key") ? "critical" : "high",
        evidence: `Anonymous key read ${probe.anonRows} row(s) from ${probe.table}`,
        rootCause: "RLS policy or grant allows anonymous reads on a private table",
        impact: "Cross-user data exposure without signing in",
        recommendation: "Revoke anon access / tighten the RLS policy; never weaken RLS to fix app errors",
        status: "pending-approval",
      });
    }
  }

  if (m.corsWildcardWithCredentials) {
    add({
      id: "cors-wildcard-credentials",
      category: "CORS",
      component: "API",
      severity: "high",
      evidence: "Access-Control-Allow-Origin: * together with Allow-Credentials: true",
      rootCause: "CORS policy reflects/wildcards origins with credentials",
      impact: "Any site can make credentialed requests as the signed-in user",
      recommendation: "Allowlist exact origins when credentials are enabled",
      status: "pending-approval",
    });
  }
  if (m.httpRedirectsToHttps === false) {
    add({
      id: "http-no-https-redirect",
      category: "Infrastructure",
      component: "http://ceyo.si",
      severity: "medium",
      evidence: "Plain HTTP did not redirect to HTTPS",
      rootCause: "HTTPS enforcement missing at the edge",
      impact: "Traffic can be intercepted or downgraded",
      recommendation: "Enable Always Use HTTPS in Cloudflare",
    });
  }
  if (m.apiCacheControl != null && !/no-store|private/.test(m.apiCacheControl)) {
    add({
      id: "api-cacheable",
      category: "Cache security",
      component: "Admin API",
      severity: "medium",
      evidence: `Cache-Control: ${m.apiCacheControl} on an authenticated API response`,
      rootCause: "Authenticated responses are cacheable by shared caches",
      impact: "Private responses could be served to another user from cache",
      recommendation: "Send Cache-Control: no-store on authenticated API responses",
    });
  }
  return findings;
}

const SEVERITY_COST: Record<Severity, number> = {
  critical: 40, high: 20, medium: 8, low: 3, informational: 0,
};

export function scoreFindings(findings: SecurityFinding[]): number {
  const cost = findings
    .filter((f) => f.status !== "fixed" && f.status !== "rejected")
    .reduce((sum, f) => sum + SEVERITY_COST[f.severity], 0);
  return Math.max(0, Math.min(100, 100 - cost));
}

export function buildReport(args: {
  runDate: string;
  kind: string;
  status: string;
  score: number;
  metrics: SecurityMetrics;
  findings: SecurityFinding[];
  fixes: string[];
}): string {
  const bySeverity = (s: Severity) => args.findings.filter((f) => f.severity === s).length;
  const lines = [
    "CEYO DAILY SECURITY REPORT",
    `Date: ${args.runDate} (Africa/Cairo) · Kind: ${args.kind} · Status: ${args.status}`,
    `Security risk score: ${args.score}/100 (critical ${bySeverity("critical")}, high ${bySeverity("high")}, medium ${bySeverity("medium")}, low ${bySeverity("low")})`,
    "",
    "Header probes:",
    ...args.metrics.headers.map(
      (p) => `- ${p.name}: ${p.error ? `FAILED (${p.error})` : `HTTP ${p.status}, headers ${Object.keys(p.headers).join(", ") || "none of the checked set"}`}`,
    ),
    "Unauthenticated access probes:",
    ...args.metrics.access.map(
      (p) => `- ${p.name}: ${p.error ? `FAILED (${p.error})` : `HTTP ${p.status}${p.sensitiveMarker ? " SENSITIVE MARKERS" : ""}`}`,
    ),
    "RLS anonymous-read probes:",
    ...args.metrics.rls.map(
      (p) => `- ${p.table}: ${p.anonRows == null ? `not measured (${p.error ?? "unavailable"})` : `${p.anonRows} row(s) readable anonymously`}`,
    ),
    `- CORS wildcard+credentials: ${args.metrics.corsWildcardWithCredentials == null ? "not measured" : args.metrics.corsWildcardWithCredentials ? "YES" : "no"}`,
    `- HTTP -> HTTPS redirect: ${args.metrics.httpRedirectsToHttps == null ? "not measured" : args.metrics.httpRedirectsToHttps ? "yes" : "NO"}`,
    `- Admin API Cache-Control: ${args.metrics.apiCacheControl ?? "not measured"}`,
    "- Dependency CVEs and repository secret scan: run in the security-guardian GitHub workflow (npm audit + gitleaks); check that workflow run for results.",
    "- Cross-user (User A vs User B) and AI prompt-injection depth tests: not run by this automated cycle; residual risk remains.",
    "",
    `Findings (${args.findings.length}):`,
    ...(args.findings.length
      ? args.findings.map((f) => `- [${f.severity}/${f.status}] ${f.category} · ${f.component} — ${f.evidence}`)
      : ["- None in this run. This does not prove Ceyo is secure; see untested areas above."]),
    "",
    `Automatic remediation applied (${args.fixes.length}):`,
    ...(args.fixes.length ? args.fixes.map((f) => `- ${f}`) : ["- None. Medium/high-risk fixes require owner approval."]),
  ];
  return lines.join("\n");
}
