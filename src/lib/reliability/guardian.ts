/** Ceyo Reliability Guardian — pure logic (checks, incidents, scoring, report).
 * Real measurements only: anything not measured is reported as such. */

export type CheckResult = {
  name: string;
  component: string;
  ok: boolean | null; // null = not measured
  detail: string;
  latencyMs: number | null;
};

export type Incident = {
  id: string;
  severity: "critical" | "high" | "medium" | "low";
  component: string;
  evidence: string;
  userImpact: string;
  probableCause: string;
  recommendedAction: string;
  status: "open" | "pending-approval";
};

export type ReliabilityMetrics = {
  checks: CheckResult[];
  measuredAt: string;
};

export function scoreChecks(checks: CheckResult[]): number {
  const measured = checks.filter((c) => c.ok !== null);
  if (!measured.length) return 0;
  const passed = measured.filter((c) => c.ok).length;
  let score = Math.round((passed / measured.length) * 100);
  // Unmeasured coverage lowers confidence, never inflates the score.
  score -= Math.min(20, (checks.length - measured.length) * 4);
  return Math.max(0, Math.min(100, score));
}

export function buildIncidents(checks: CheckResult[], runDate: string): Incident[] {
  const incidents: Incident[] = [];
  checks.forEach((c, i) => {
    if (c.ok === false) {
      const critical = /landing|web app|health|database/i.test(c.name);
      incidents.push({
        id: `REL-${runDate}-${i + 1}`,
        severity: critical ? "critical" : "high",
        component: c.component,
        evidence: `${c.name}: ${c.detail}`,
        userImpact: critical
          ? "Users may be unable to reach or use Ceyo"
          : "A supporting surface is degraded; core chat may still work",
        probableCause: "Deployment, edge, provider, or dependency failure — confirm from logs before acting",
        recommendedAction: "Check the latest deployment and provider status, then re-run the audit; no automatic rollback without approval",
        status: "pending-approval",
      });
    } else if (c.ok === null) {
      incidents.push({
        id: `REL-${runDate}-${i + 1}`,
        severity: "medium",
        component: c.component,
        evidence: `${c.name}: not measured (${c.detail})`,
        userImpact: "Unknown — this area has no reliability coverage yet",
        probableCause: "Missing table, key, or telemetry on this deployment",
        recommendedAction: "Apply the guardian migration / confirm service key, then re-run",
        status: "pending-approval",
      });
    }
  });
  return incidents;
}

export function buildReliabilityReport(args: {
  runDate: string; kind: string; status: string; score: number;
  metrics: ReliabilityMetrics; incidents: Incident[]; recoveries: string[];
}): string {
  const lines = [
    "CEYO RELIABILITY DAILY REPORT",
    `Date: ${args.runDate} (Africa/Cairo) · Kind: ${args.kind} · Status: ${args.status}`,
    `Overall reliability score: ${args.score}/100`,
    "",
    "Checks:",
    ...args.metrics.checks.map(
      (c) => `- ${c.name}: ${c.ok === null ? "NOT MEASURED" : c.ok ? "OK" : "FAILED"} — ${c.detail}${c.latencyMs == null ? "" : ` (${Math.round(c.latencyMs)}ms)`}`,
    ),
    "",
    `Incidents (${args.incidents.length}):`,
    ...(args.incidents.length
      ? args.incidents.map((x) => `- [${x.severity}/${x.status}] ${x.id} ${x.component} — ${x.evidence}`)
      : ["- None. All measured checks passed."]),
    "",
    `Safe recovery actions (${args.recoveries.length}):`,
    ...(args.recoveries.length ? args.recoveries.map((r) => `- ${r}`) : ["- None."]),
    "",
    "Not covered by this audit: visual regression screenshots, long-session memory, load capacity, backup restore — reported unknown until those probes exist.",
  ];
  return lines.join("\n");
}
