/** Ceyo Performance Guardian — pure logic (budgets, scoring, findings, report).
 * Real measurements only: anything not measured is reported as such. */

export type ProbeResult = {
  name: string;
  url: string;
  ok: boolean;
  status: number | null;
  ttfbMs: number | null;
  totalMs: number | null;
  bytes: number | null;
  cache: string | null;
  encoding: string | null;
  error: string | null;
};

export type GuardianMetrics = {
  probes: ProbeResult[];
  dbMs: number | null;
  dbError: string | null;
  jsBytes: number | null;
  cssBytes: number | null;
  measuredAt: string;
};

export type Finding = {
  problem: string;
  evidence: string;
  rootCause: string;
  component: string;
  solution: string;
  expectedImprovement: string;
  risk: "low" | "medium" | "high";
  status: "open" | "fixed" | "pending-approval";
};

export const BUDGETS = {
  ttfbMs: 800,
  totalMs: 2500,
  htmlBytes: 350_000,
  dbMs: 400,
  jsBytes: 900_000,
  cssBytes: 250_000,
  regressionPct: 25,
};

export function cairoParts(date = new Date()): { date: string; hour: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) % 24 };
}

/** Next 03:00 Africa/Cairo as an ISO instant (searches forward hour by hour). */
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
    if (hour === 3 && minute === 0) return candidate.toISOString();
  }
  return new Date(from.getTime() + 86400_000).toISOString();
}

export function scoreMetrics(m: GuardianMetrics): number {
  let score = 100;
  for (const p of m.probes) {
    if (!p.ok) score -= 18;
    if (p.ttfbMs != null && p.ttfbMs > BUDGETS.ttfbMs) score -= 6;
    if (p.totalMs != null && p.totalMs > BUDGETS.totalMs) score -= 6;
    if (p.bytes != null && p.bytes > BUDGETS.htmlBytes) score -= 4;
  }
  if (m.dbMs == null) score -= 8;
  else if (m.dbMs > BUDGETS.dbMs) score -= 8;
  if (m.jsBytes != null && m.jsBytes > BUDGETS.jsBytes) score -= 6;
  if (m.cssBytes != null && m.cssBytes > BUDGETS.cssBytes) score -= 4;
  return Math.max(0, Math.min(100, score));
}

export function buildFindings(
  m: GuardianMetrics,
  previous: GuardianMetrics | null,
): Finding[] {
  const findings: Finding[] = [];
  const add = (f: Finding) => findings.push(f);
  for (const p of m.probes) {
    if (!p.ok) {
      add({
        problem: `${p.name} probe failed`,
        evidence: p.error ?? `HTTP ${p.status}`,
        rootCause: "Origin or edge did not return a healthy response during the audit",
        component: p.url,
        solution: "Check the deployment and Cloudflare Worker for this host, then re-run the audit",
        expectedImprovement: "Restores the surface; latency impact unmeasured until healthy",
        risk: "high",
        status: "pending-approval",
      });
      continue;
    }
    if (p.ttfbMs != null && p.ttfbMs > BUDGETS.ttfbMs) {
      add({
        problem: `${p.name} TTFB over budget`,
        evidence: `${Math.round(p.ttfbMs)}ms > ${BUDGETS.ttfbMs}ms budget`,
        rootCause: "Slow origin render or cache miss on the edge",
        component: p.url,
        solution: "Warm the public-page edge cache and profile the origin render",
        expectedImprovement: "Cache HIT typically cuts TTFB to edge latency",
        risk: "low",
        status: "open",
      });
    }
    if (p.bytes != null && p.bytes > BUDGETS.htmlBytes) {
      add({
        problem: `${p.name} HTML payload over budget`,
        evidence: `${Math.round(p.bytes / 1024)}KB > ${Math.round(BUDGETS.htmlBytes / 1024)}KB budget`,
        rootCause: "Inline payload or uncompressed markup in the first response",
        component: p.url,
        solution: "Trim inline data and confirm Brotli/gzip at the edge",
        expectedImprovement: "Faster first paint on slow networks",
        risk: "medium",
        status: "open",
      });
    }
    const prev = previous?.probes.find((x) => x.name === p.name);
    if (prev?.ttfbMs && p.ttfbMs && p.ttfbMs > prev.ttfbMs * (1 + BUDGETS.regressionPct / 100)) {
      add({
        problem: `${p.name} TTFB regressed`,
        evidence: `${Math.round(prev.ttfbMs)}ms -> ${Math.round(p.ttfbMs)}ms (+${Math.round((p.ttfbMs / prev.ttfbMs - 1) * 100)}%)`,
        rootCause: "Change since the previous audit (deploy, cache, or origin load)",
        component: p.url,
        solution: "Compare the last deploy and re-run; escalate if it persists two runs",
        expectedImprovement: "Back to previous TTFB once the cause is removed",
        risk: "medium",
        status: "open",
      });
    }
  }
  if (m.dbMs == null) {
    add({
      problem: "Database latency not measured",
      evidence: m.dbError ?? "no service-role database access on this deployment",
      rootCause: "Guardian tables or service key unavailable here",
      component: "Supabase PostgreSQL",
      solution: "Apply the guardian migration and confirm the service key on the deployment",
      expectedImprovement: "Enables DB latency tracking and run history",
      risk: "low",
      status: "pending-approval",
    });
  } else if (m.dbMs > BUDGETS.dbMs) {
    add({
      problem: "Database probe over budget",
      evidence: `${Math.round(m.dbMs)}ms > ${BUDGETS.dbMs}ms budget`,
      rootCause: "Pool saturation, slow query, or network path to Supabase",
      component: "Supabase PostgreSQL",
      solution: "Check pg_stat_statements and pooler saturation before changing indexes",
      expectedImprovement: "Lower API p95 on data-backed routes",
      risk: "medium",
      status: "pending-approval",
    });
  }
  if (m.jsBytes != null && m.jsBytes > BUDGETS.jsBytes) {
    add({
      problem: "Initial JavaScript over budget",
      evidence: `${Math.round(m.jsBytes / 1024)}KB > ${Math.round(BUDGETS.jsBytes / 1024)}KB budget`,
      rootCause: "Heavy chunks on the first screen",
      component: "Frontend bundle",
      solution: "Split non-first-screen code behind lazy routes",
      expectedImprovement: "Faster hydration and INP on mid-range phones",
      risk: "medium",
      status: "open",
    });
  }
  return findings;
}

export function buildReport(args: {
  runDate: string;
  kind: string;
  status: string;
  score: number;
  metrics: GuardianMetrics;
  findings: Finding[];
  fixes: string[];
}): string {
  const lines = [
    "CEYO PERFORMANCE DAILY REPORT",
    `Date: ${args.runDate} (Africa/Cairo) · Kind: ${args.kind} · Status: ${args.status}`,
    `Overall performance score: ${args.score}/100`,
    "",
    "Measured probes:",
    ...args.metrics.probes.map(
      (p) =>
        `- ${p.name}: ${p.ok ? `HTTP ${p.status}, TTFB ${p.ttfbMs == null ? "n/a" : Math.round(p.ttfbMs) + "ms"}, total ${p.totalMs == null ? "n/a" : Math.round(p.totalMs) + "ms"}, ${p.bytes == null ? "n/a" : Math.round(p.bytes / 1024) + "KB"}, cache ${p.cache ?? "n/a"}` : `FAILED (${p.error ?? p.status})`}`,
    ),
    `- Database probe: ${args.metrics.dbMs == null ? `not measured (${args.metrics.dbError ?? "unavailable"})` : Math.round(args.metrics.dbMs) + "ms"}`,
    `- Initial JS/CSS: ${args.metrics.jsBytes == null ? "not measured" : Math.round(args.metrics.jsBytes / 1024) + "KB"} / ${args.metrics.cssBytes == null ? "not measured" : Math.round(args.metrics.cssBytes / 1024) + "KB"}`,
    "- Core Web Vitals (LCP/INP/CLS) and AI time-to-first-token: not measured by this server audit; needs RUM/browser runs, never invented here.",
    "",
    `Findings (${args.findings.length}):`,
    ...(args.findings.length
      ? args.findings.map((f) => `- [${f.risk}/${f.status}] ${f.problem} — ${f.evidence}`)
      : ["- None over budget in this run."]),
    "",
    `Automatic fixes applied (${args.fixes.length}):`,
    ...(args.fixes.length ? args.fixes.map((f) => `- ${f}`) : ["- None."]),
  ];
  return lines.join("\n");
}
