/** Ceyo Control Center — pure aggregation logic.
 * Verified healthy / warning / critical / unknown / unavailable are kept
 * distinct; unknown is never displayed as healthy. */
import type { Alert, GuardianId, HealthStatus } from "@/lib/guardians/registry";

export type ModuleResult = {
  id: GuardianId;
  name: string;
  status: HealthStatus;
  score: number | null;
  detail: string;
  lastRunAt: string | null;
  nextRunAt: string;
  findings: { problem: string; evidence: string; risk: string; status: string }[];
};

export function overallScore(modules: ModuleResult[]): number | null {
  const scored = modules.filter((m) => m.score != null);
  if (!scored.length) return null;
  return Math.round(scored.reduce((s, m) => s + (m.score ?? 0), 0) / scored.length);
}

export function overallStatus(modules: ModuleResult[]): HealthStatus {
  if (modules.some((m) => m.status === "critical")) return "critical";
  if (modules.some((m) => m.status === "warning")) return "warning";
  if (modules.every((m) => m.status === "healthy")) return "healthy";
  if (modules.some((m) => m.status === "healthy")) return "warning";
  return "unknown";
}

export function buildControlReport(args: {
  runDate: string; kind: string; modules: ModuleResult[]; alerts: Alert[];
}): string {
  const score = overallScore(args.modules);
  const lines = [
    "CEYO CONTROL CENTER — DAILY CONSOLIDATED REPORT",
    `Date: ${args.runDate} (Africa/Cairo) · Kind: ${args.kind}`,
    `Overall operational status: ${overallStatus(args.modules)} · Score: ${score == null ? "not measured" : `${score}/100`}`,
    "",
    "Guardians:",
    ...args.modules.map(
      (m) => `- ${m.name}: ${m.status}${m.score == null ? "" : ` (${m.score}/100)`} — ${m.detail}`,
    ),
    "",
    `Centralized alerts (${args.alerts.length}):`,
    ...(args.alerts.length
      ? args.alerts.map((a) => `- [${a.severity}] ${a.module}: ${a.title} — ${a.evidence}`)
      : ["- None."]),
    "",
    "Pending approvals are listed in the Control Center dashboard; nothing destructive, paid, or production-changing runs automatically.",
  ];
  return lines.join("\n");
}
