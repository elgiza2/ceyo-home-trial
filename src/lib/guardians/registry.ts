/** Ceyo Guardians — shared registry + Africa/Cairo scheduling.
 * One scheduling architecture for every Guardian; each module stays
 * independently executable. Unknown is never reported as healthy. */

export type GuardianId =
  | "performance" | "security" | "reliability" | "observability"
  | "quality" | "backup" | "finops" | "privacy" | "product" | "control"
  | "agent-ops" | "cloud-browser" | "sandbox-tools" | "memory-eval"
  | "providers" | "seo-technical" | "seo-intelligence" | "ecosystem";

export type GuardianDef = {
  id: GuardianId;
  name: string;
  /** Daily audit window, Africa/Cairo. */
  hour: number;
  minute: number;
  cadence: string;
  dashboard: string | null;
};

export const GUARDIANS: GuardianDef[] = [
  { id: "performance", name: "Performance Guardian", hour: 3, minute: 0, cadence: "Every 24 hours", dashboard: "/performance-guardian" },
  { id: "security", name: "Security Guardian", hour: 4, minute: 0, cadence: "Every 24 hours", dashboard: "/security-guardian" },
  { id: "reliability", name: "Reliability Guardian", hour: 5, minute: 0, cadence: "Every 24 hours + continuous health probes", dashboard: "/reliability-guardian" },
  { id: "observability", name: "Observability Guardian", hour: 5, minute: 30, cadence: "Continuous + full audit every 24 hours", dashboard: "/control-center" },
  { id: "quality", name: "Quality Guardian", hour: 6, minute: 0, cadence: "Smoke every 6 hours + full audit every 24 hours", dashboard: "/control-center" },
  { id: "backup", name: "Backup & Disaster Recovery Guardian", hour: 6, minute: 30, cadence: "Daily verification + weekly isolated restore test", dashboard: "/control-center" },
  { id: "finops", name: "FinOps Guardian", hour: 7, minute: 0, cadence: "Continuous cost watch + daily report", dashboard: "/control-center" },
  { id: "privacy", name: "Privacy & Compliance Guardian", hour: 7, minute: 30, cadence: "Daily audit + weekly deeper review", dashboard: "/control-center" },
  { id: "product", name: "Product Analytics Guardian", hour: 8, minute: 0, cadence: "Daily processing + weekly product report", dashboard: "/control-center" },
  { id: "control", name: "Ceyo Control Center", hour: 9, minute: 0, cadence: "Daily consolidated report", dashboard: "/control-center" },
  // Autonomous Operations Ecosystem (internal; Hamza gets the report after
  // safe fixes). Half-hour windows after the morning Guardians so heavy
  // audits never overlap; consolidated ecosystem report at 13:00 Cairo.
  { id: "agent-ops", name: "AI Agent & Multi-Agent Operations Guardian", hour: 9, minute: 30, cadence: "Every 24 hours", dashboard: "/control-center" },
  { id: "cloud-browser", name: "Cloud Computer, Browser & Resource Guardian", hour: 10, minute: 0, cadence: "Every 24 hours + continuous health probes", dashboard: "/control-center" },
  { id: "sandbox-tools", name: "Sandbox, Isolation & Tool Execution Guardian", hour: 10, minute: 30, cadence: "Every 24 hours", dashboard: "/control-center" },
  { id: "memory-eval", name: "Agent Memory & AI Evaluation Guardian", hour: 11, minute: 0, cadence: "Every 24 hours", dashboard: "/control-center" },
  { id: "providers", name: "AI Model & Provider Guardian", hour: 11, minute: 30, cadence: "Every 24 hours", dashboard: "/control-center" },
  { id: "seo-technical", name: "SEO Technical, Structured Data & International Guardian", hour: 12, minute: 0, cadence: "Every 24 hours", dashboard: "/control-center" },
  { id: "seo-intelligence", name: "SEO Intelligence Guardian", hour: 12, minute: 30, cadence: "Every 24 hours", dashboard: "/control-center" },
  { id: "ecosystem", name: "Autonomous Operations Ecosystem Report", hour: 13, minute: 0, cadence: "Daily report after safe fixes", dashboard: "/control-center" },
];

export function cairoParts(date = new Date()): { date: string; hour: number; minute: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    hour: Number(get("hour")) % 24,
    minute: Number(get("minute")),
  };
}

/** Next HH:MM Africa/Cairo as an ISO instant (DST-safe forward search). */
export function nextRunAt(hour: number, minute: number, from = new Date()): string {
  const start = new Date(from.getTime());
  start.setUTCSeconds(0, 0);
  for (let m = 1; m <= 60 * 49; m++) {
    const candidate = new Date(start.getTime() + m * 60_000);
    const p = cairoParts(candidate);
    if (p.hour === hour && p.minute === minute) return candidate.toISOString();
  }
  return new Date(from.getTime() + 86400_000).toISOString();
}

export type HealthStatus = "healthy" | "warning" | "critical" | "unknown" | "unavailable";

/** Derive status from a real score and run freshness. No score = unknown. */
export function deriveStatus(args: {
  score: number | null;
  lastRunAt: string | null;
  available: boolean;
  now?: Date;
}): HealthStatus {
  if (!args.available) return "unavailable";
  if (args.score == null || !args.lastRunAt) return "unknown";
  const ageH = ((args.now ?? new Date()).getTime() - new Date(args.lastRunAt).getTime()) / 3600_000;
  if (ageH > 36) return "unknown"; // stale run proves nothing about today
  if (args.score < 50) return "critical";
  if (args.score < 80 || ageH > 26) return "warning";
  return "healthy";
}

export type Alert = {
  key: string;
  severity: "critical" | "high" | "medium" | "low";
  module: string;
  title: string;
  evidence: string;
};

/** Centralized alerting: dedupe by key, highest severity wins, sorted. */
export function dedupeAlerts(alerts: Alert[]): Alert[] {
  const rank = { critical: 0, high: 1, medium: 2, low: 3 } as const;
  const byKey = new Map<string, Alert>();
  for (const a of alerts) {
    const prev = byKey.get(a.key);
    if (!prev || rank[a.severity] < rank[prev.severity]) byKey.set(a.key, a);
  }
  return [...byKey.values()].sort((a, b) => rank[a.severity] - rank[b.severity]);
}
