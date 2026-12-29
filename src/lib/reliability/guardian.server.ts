import { cairoParts, nextRunAt } from "@/lib/guardians/registry";
import { httpProbe, serviceDb, tableCount } from "@/lib/guardians/shared.server";
import {
  buildIncidents, buildReliabilityReport, scoreChecks,
  type CheckResult, type ReliabilityMetrics,
} from "./guardian";

/** Ceyo Reliability Guardian — daily 05:00 Africa/Cairo audit.
 * Synthetic checks against the real surfaces + DB/queue/agent tables.
 * Safe recovery only: re-probe transient failures with bounded retries;
 * never deletes data, changes auth/RLS, or rolls back production. */

const SURFACES = [
  { name: "Landing availability", url: "https://ceyo.si/" },
  { name: "Pricing availability", url: "https://ceyo.si/pricing" },
  { name: "Web app availability", url: "https://web.ceyo.si/" },
  { name: "App host availability", url: "https://app.ceyo.si/" },
  { name: "Telegram host availability", url: "https://telegram.ceyo.si/" },
  { name: "Health API", url: "https://web.ceyo.si/api/public/health" },
];

async function surfaceCheck(name: string, url: string, recoveries: string[]): Promise<CheckResult> {
  let probe = await httpProbe(url);
  if (!probe.ok) {
    // Bounded retry: one re-probe after a short pause (transient blip vs outage).
    await new Promise((r) => setTimeout(r, 1500));
    const retry = await httpProbe(url);
    if (retry.ok) {
      recoveries.push(`${name} recovered on bounded retry (first ${probe.error ?? probe.status}, then HTTP ${retry.status})`);
      probe = retry;
    }
  }
  return {
    name, component: url, ok: probe.ok, latencyMs: probe.latencyMs,
    detail: probe.ok ? `HTTP ${probe.status}` : (probe.error ?? `HTTP ${probe.status}`),
  };
}

export async function collectReliability(recoveries: string[]): Promise<ReliabilityMetrics> {
  const db = serviceDb();
  const checks: CheckResult[] = [];
  checks.push(...await Promise.all(SURFACES.map((s) => surfaceCheck(s.name, s.url, recoveries))));

  // Auth guard must reject anonymous admin access (403 = guard alive).
  const guard = await httpProbe("https://web.ceyo.si/api/perf-guardian");
  checks.push({
    name: "Admin API auth guard", component: "web.ceyo.si/api/perf-guardian",
    ok: guard.status === 401 || guard.status === 403, latencyMs: guard.latencyMs,
    detail: `anonymous request -> HTTP ${guard.status ?? guard.error}${guard.status === 200 ? " (HTML fallback: route not live on this host yet, or guard broken)" : ""}`,
  });

  // Database + queue/agent tables (count-only, no user content read).
  for (const [name, table] of [
    ["Database connectivity", "profiles"],
    ["Agent jobs queue table", "agent_jobs"],
    ["Routines scheduler table", "agent_routines"],
    ["SLO events table", "slo_events"],
  ] as const) {
    const r = await tableCount(db, table);
    checks.push({
      name, component: `Supabase ${table}`,
      ok: r.count === null ? null : true, latencyMs: r.latencyMs,
      detail: r.count === null ? (r.error ?? "unavailable") : `${r.count} rows`,
    });
  }

  // Stuck agent jobs: running longer than 2 hours (if columns exist).
  if (db) {
    const cutoff = new Date(Date.now() - 2 * 3600_000).toISOString();
    const { count, error } = await db.from("agent_jobs")
      .select("id", { head: true, count: "exact" })
      .eq("status", "running").lt("created_at", cutoff);
    checks.push({
      name: "Stuck agent jobs (>2h running)", component: "Supabase agent_jobs",
      ok: error ? null : (count ?? 0) === 0, latencyMs: null,
      detail: error ? error.message : `${count ?? 0} stuck`,
    });
  } else {
    checks.push({
      name: "Stuck agent jobs (>2h running)", component: "Supabase agent_jobs",
      ok: null, latencyMs: null, detail: "service key missing on this deployment",
    });
  }

  return { checks, measuredAt: new Date().toISOString() };
}

export type ReliabilityRunResult = {
  ok: boolean; skipped?: string; runId?: string; score?: number;
  report?: string; persisted: boolean;
};

export async function runReliability(args: {
  kind: "scheduled" | "manual-audit";
}): Promise<ReliabilityRunResult> {
  const db = serviceDb();
  const { date: runDate, hour } = cairoParts();
  if (args.kind === "scheduled" && hour !== 5) {
    return { ok: true, skipped: `not 05:00 Africa/Cairo (hour ${hour})`, persisted: false };
  }
  if (db && args.kind === "scheduled") {
    const { data: state } = await db.from("reliability_guardian_state")
      .select("paused").eq("id", 1).maybeSingle();
    if (state?.paused) return { ok: true, skipped: "scheduler paused", persisted: true };
  }

  let runId: string | undefined;
  let persisted = false;
  if (db) {
    const claim = {
      run_date: runDate, kind: args.kind, status: "running",
      ...(args.kind === "scheduled" ? { scheduled_date: runDate } : {}),
    };
    const { data, error } = await db.from("reliability_guardian_runs")
      .insert(claim).select("id").single();
    if (error) {
      if (args.kind === "scheduled" && /duplicate|unique/i.test(error.message)) {
        return { ok: true, skipped: "already ran today (duplicate prevented)", persisted: true };
      }
    } else { runId = data.id as string; persisted = true; }
  }

  try {
    const recoveries: string[] = [];
    const metrics = await collectReliability(recoveries);
    const incidents = buildIncidents(metrics.checks, runDate);
    const score = scoreChecks(metrics.checks);
    const report = buildReliabilityReport({
      runDate, kind: args.kind, status: "completed", score, metrics, incidents, recoveries,
    });
    if (db && runId) {
      await db.from("reliability_guardian_runs").update({
        status: "completed", score, metrics, incidents, recoveries, report,
        finished_at: new Date().toISOString(),
      }).eq("id", runId);
    }
    return { ok: true, runId, score, report, persisted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "audit failed";
    if (db && runId) {
      await db.from("reliability_guardian_runs")
        .update({ status: "failed", report: message, finished_at: new Date().toISOString() })
        .eq("id", runId);
    }
    return { ok: false, runId, report: message, persisted };
  }
}

export async function reliabilityStatus() {
  const db = serviceDb();
  const base = { nextRunAt: nextRunAt(5, 0), paused: false, runs: [] as unknown[], persisted: false };
  if (!db) return base;
  const [{ data: state }, { data: runs, error }] = await Promise.all([
    db.from("reliability_guardian_state").select("paused").eq("id", 1).maybeSingle(),
    db.from("reliability_guardian_runs")
      .select("id,run_date,kind,status,score,metrics,incidents,recoveries,report,created_at,finished_at")
      .order("created_at", { ascending: false }).limit(30),
  ]);
  if (error) return base;
  return { nextRunAt: nextRunAt(5, 0), paused: !!state?.paused, runs: runs ?? [], persisted: true };
}

export async function setReliabilityPaused(paused: boolean): Promise<boolean> {
  const db = serviceDb();
  if (!db) return false;
  const { error } = await db.from("reliability_guardian_state")
    .upsert({ id: 1, paused, updated_at: new Date().toISOString() });
  return !error;
}
