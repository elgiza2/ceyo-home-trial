import {
  GUARDIANS, cairoParts, dedupeAlerts, deriveStatus, nextRunAt,
  type Alert, type GuardianId,
} from "@/lib/guardians/registry";
import { httpProbe, serviceDb, tableCount } from "@/lib/guardians/shared.server";
import { buildControlReport, overallScore, overallStatus, type ModuleResult } from "./center";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Ceyo Control Center server: aggregates every Guardian from real data.
 * Modules without telemetry report unknown/unavailable, never healthy.
 * No spending, no destructive change, no private user content in reports. */

type LatestRun = { score: number | null; created_at: string; findings?: unknown; incidents?: unknown } | null;

async function latestRun(db: SupabaseClient | null, table: string): Promise<LatestRun> {
  if (!db) return null;
  const { data, error } = await db.from(table)
    .select("score,created_at").eq("status", "completed")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error || !data) return null;
  return data as LatestRun;
}

function moduleBase(id: GuardianId) {
  const def = GUARDIANS.find((g) => g.id === id)!;
  return { id, name: def.name, nextRunAt: nextRunAt(def.hour, def.minute) };
}

async function guardianModule(
  db: SupabaseClient | null, id: GuardianId, table: string, missingDetail: string,
): Promise<ModuleResult> {
  const run = await latestRun(db, table);
  return {
    ...moduleBase(id),
    status: deriveStatus({ score: run?.score ?? null, lastRunAt: run?.created_at ?? null, available: !!db }),
    score: run?.score ?? null,
    detail: run ? `last run ${run.created_at}` : missingDetail,
    lastRunAt: run?.created_at ?? null,
    findings: [],
  };
}

export async function collectModules(): Promise<{ modules: ModuleResult[]; alerts: Alert[] }> {
  const db = serviceDb();
  const alerts: Alert[] = [];
  const modules: ModuleResult[] = [];

  modules.push(await guardianModule(db, "performance", "perf_guardian_runs",
    "no persisted run yet (migration/history pending)"));
  modules.push(await guardianModule(db, "security", "security_guardian_runs",
    "no persisted run yet (Security Guardian history pending)"));
  modules.push(await guardianModule(db, "reliability", "reliability_guardian_runs",
    "no persisted run yet (migration/history pending)"));

  // Observability: live health probe + SLO event volume (aggregate only).
  const [health, slo] = await Promise.all([
    httpProbe("https://web.ceyo.si/api/public/health"),
    tableCount(db, "slo_events"),
  ]);
  modules.push({
    ...moduleBase("observability"),
    status: health.ok ? "healthy" : "critical",
    score: health.ok ? 100 : 0,
    detail: `health API HTTP ${health.status ?? health.error} in ${Math.round(health.latencyMs)}ms; SLO events ${slo.count ?? "not measured"}`,
    lastRunAt: new Date().toISOString(), findings: [],
  });
  if (!health.ok) alerts.push({
    key: "observability:health", severity: "critical", module: "Observability",
    title: "Health API failing", evidence: health.error ?? `HTTP ${health.status}`,
  });

  // Quality: synthetic smoke of critical public journeys + admin guard.
  const smoke = await Promise.all([
    httpProbe("https://ceyo.si/"),
    httpProbe("https://ceyo.si/pricing"),
    httpProbe("https://web.ceyo.si/"),
    httpProbe("https://web.ceyo.si/api/perf-guardian"),
  ]);
  const smokeOk = [smoke[0].ok, smoke[1].ok, smoke[2].ok, smoke[3].status === 401 || smoke[3].status === 403];
  const smokeScore = Math.round((smokeOk.filter(Boolean).length / smokeOk.length) * 100);
  modules.push({
    ...moduleBase("quality"),
    status: smokeScore === 100 ? "healthy" : smokeScore >= 50 ? "warning" : "critical",
    score: smokeScore,
    detail: `smoke ${smokeOk.filter(Boolean).length}/${smokeOk.length} (landing, pricing, web app, admin guard); full E2E/visual regression not in this probe`,
    lastRunAt: new Date().toISOString(), findings: [],
  });

  // Backup: cannot verify from inside the app without a management token.
  modules.push({
    ...moduleBase("backup"), status: "unknown", score: null,
    detail: "backup freshness/restore not verifiable from the app — needs Supabase management access; never assumed healthy",
    lastRunAt: null,
    findings: [{
      problem: "Backup verification unavailable", evidence: "no management token in app",
      risk: "high", status: "pending-approval",
    }],
  });
  alerts.push({
    key: "backup:unverified", severity: "high", module: "Backup",
    title: "Backup/restore unverified", evidence: "no management access from app",
  });

  // FinOps: aggregate usage/payment counts only; no billing API = estimates off.
  const [usage, orders] = await Promise.all([
    tableCount(db, "trial_token_usage"),
    tableCount(db, "payment_orders"),
  ]);
  const finopsMeasured = usage.count !== null || orders.count !== null;
  modules.push({
    ...moduleBase("finops"),
    status: finopsMeasured ? "warning" : "unknown",
    score: null,
    detail: finopsMeasured
      ? `usage rows ${usage.count ?? "n/a"}, payment orders ${orders.count ?? "n/a"}; provider billing not connected, so no cost figures are invented`
      : "usage/payment tables not readable on this deployment",
    lastRunAt: finopsMeasured ? new Date().toISOString() : null, findings: [],
  });

  // Privacy: security headers on the public surface (real response headers).
  const landing = await httpProbe("https://ceyo.si/");
  const headerChecks = [
    ["HSTS", landing.headers["strict-transport-security"]],
    ["CSP", landing.headers["content-security-policy"]],
    ["X-Frame-Options", landing.headers["x-frame-options"]],
    ["X-Content-Type-Options", landing.headers["x-content-type-options"]],
  ] as const;
  const present = headerChecks.filter(([, v]) => !!v).map(([n]) => n);
  const missing = headerChecks.filter(([, v]) => !v).map(([n]) => n);
  modules.push({
    ...moduleBase("privacy"),
    status: missing.length === 0 ? "healthy" : "warning",
    score: Math.round((present.length / headerChecks.length) * 100),
    detail: `headers present: ${present.join(", ") || "none"}; missing: ${missing.join(", ") || "none"}. Legal compliance is not claimed.`,
    lastRunAt: new Date().toISOString(),
    findings: missing.map((n) => ({
      problem: `Missing ${n} header`, evidence: "ceyo.si response", risk: "medium", status: "open",
    })),
  });

  // Product: aggregate counts only, never private conversations.
  const [profiles, bots, messages] = await Promise.all([
    tableCount(db, "profiles"), tableCount(db, "bots"), tableCount(db, "messages"),
  ]);
  const productMeasured = profiles.count !== null;
  modules.push({
    ...moduleBase("product"),
    status: productMeasured ? "healthy" : "unknown", score: null,
    detail: productMeasured
      ? `users ${profiles.count}, bots ${bots.count ?? "n/a"}, messages ${messages.count ?? "n/a"} (aggregates only)`
      : "product tables not readable on this deployment",
    lastRunAt: productMeasured ? new Date().toISOString() : null, findings: [],
  });

  // Guardian health: stale/missing guardians become alerts (self-monitoring).
  for (const m of modules) {
    if (m.status === "critical") alerts.push({
      key: `guardian:${m.id}:critical`, severity: "critical", module: m.name,
      title: `${m.name} critical`, evidence: m.detail,
    });
    if ((m.status === "unknown" || m.status === "unavailable") && ["performance", "security", "reliability"].includes(m.id)) alerts.push({
      key: `guardian:${m.id}:unknown`, severity: "medium", module: m.name,
      title: `${m.name} has no verified recent run`, evidence: m.detail,
    });
  }

  // Autonomous Operations Ecosystem: agent/cloud/browser/sandbox/tools/
  // memory/eval/providers/SEO modules on the same scheduler + dashboard.
  const { collectEcosystem } = await import("./ecosystem.server");
  const eco = await collectEcosystem(db);
  modules.push(...eco.modules);
  alerts.push(...eco.alerts);

  const scoredModules = modules.filter((m) => m.id !== "ecosystem");
  const control: ModuleResult = {
    ...moduleBase("control"),
    status: overallStatus(scoredModules), score: overallScore(scoredModules),
    detail: "consolidated from the modules above at collection time",
    lastRunAt: new Date().toISOString(), findings: [],
  };
  modules.push(control);
  return { modules, alerts: dedupeAlerts(alerts) };
}

export async function controlStatus() {
  const db = serviceDb();
  const { modules, alerts } = await collectModules();
  let runs: unknown[] = [];
  let paused = false;
  let persisted = false;
  let changes: unknown[] = [];
  if (db) {
    const [state, runRows, changeRows] = await Promise.all([
      db.from("control_center_state").select("paused").eq("id", 1).maybeSingle(),
      db.from("control_center_runs")
        .select("id,run_date,module,kind,status,score,report,created_at")
        .order("created_at", { ascending: false }).limit(30),
      db.from("control_center_changes")
        .select("id,created_at,actor,action,detail,approval_status")
        .order("created_at", { ascending: false }).limit(30),
    ]);
    paused = !!state.data?.paused;
    if (!runRows.error) { runs = runRows.data ?? []; persisted = true; }
    if (!changeRows.error) changes = changeRows.data ?? [];
  }
  return {
    modules, alerts, runs, changes, paused, persisted,
    overallStatus: overallStatus(modules.filter((m) => m.id !== "ecosystem" && m.id !== "control")),
    overallScore: overallScore(modules.filter((m) => m.id !== "ecosystem" && m.id !== "control")),
    schedule: GUARDIANS.map((g) => ({
      id: g.id, name: g.name, cadence: g.cadence,
      window: `${String(g.hour).padStart(2, "0")}:${String(g.minute).padStart(2, "0")} Africa/Cairo`,
      nextRunAt: nextRunAt(g.hour, g.minute), dashboard: g.dashboard,
    })),
  };
}

async function recordChange(actor: string, action: string, detail: string, approval = "not-required") {
  const db = serviceDb();
  if (!db) return;
  await db.from("control_center_changes").insert({
    actor, action, detail, approval_status: approval,
  }).then(() => undefined, () => undefined);
}

/** One scheduled/manual Control Center cycle for a module window.
 * Dedupe: unique (scheduled_date, module) row = lock + duplicate prevention. */
export async function runControlModule(args: {
  module: GuardianId; kind: "scheduled" | "manual";
}): Promise<{ ok: boolean; skipped?: string; score?: number | null; report?: string; persisted: boolean }> {
  const db = serviceDb();
  const { date: runDate, hour, minute } = cairoParts();
  const def = GUARDIANS.find((g) => g.id === args.module)!;
  if (args.kind === "scheduled" && (hour !== def.hour || minute > def.minute + 29)) {
    return { ok: true, skipped: `outside ${def.name} window`, persisted: false };
  }
  if (db && args.kind === "scheduled") {
    const { data: state } = await db.from("control_center_state")
      .select("paused").eq("id", 1).maybeSingle();
    if (state?.paused) return { ok: true, skipped: "scheduler paused", persisted: true };
  }

  // Reliability window runs the real Reliability audit, not just aggregation.
  if (args.module === "reliability") {
    const { runReliability } = await import("@/lib/reliability/guardian.server");
    const r = await runReliability({ kind: args.kind === "scheduled" ? "scheduled" : "manual-audit" });
    await recordChange("reliability-guardian", `run:${args.kind}`, r.skipped ?? `score ${r.score ?? "n/a"}`);
    return { ok: r.ok, skipped: r.skipped, score: r.score ?? null, report: r.report, persisted: r.persisted };
  }

  let runId: string | undefined;
  let persisted = false;
  if (db) {
    const claim = {
      run_date: runDate, module: args.module, kind: args.kind, status: "running",
      ...(args.kind === "scheduled" ? { scheduled_date: runDate } : {}),
    };
    const { data, error } = await db.from("control_center_runs")
      .insert(claim).select("id").single();
    if (error) {
      if (args.kind === "scheduled" && /duplicate|unique/i.test(error.message)) {
        return { ok: true, skipped: "already ran today (duplicate prevented)", persisted: true };
      }
    } else { runId = data.id as string; persisted = true; }
  }

  try {
    const { modules, alerts } = await collectModules();
    const mine = modules.find((m) => m.id === args.module);
    const report = buildControlReport({ runDate, kind: `${args.kind}:${args.module}`, modules, alerts });
    if (db && runId) {
      await db.from("control_center_runs").update({
        status: "completed", score: mine?.score ?? null, modules, alerts, report,
        finished_at: new Date().toISOString(),
      }).eq("id", runId);
    }
    await recordChange("control-center", `run:${args.module}:${args.kind}`,
      `${mine?.status ?? "unknown"} score ${mine?.score ?? "n/a"}, ${alerts.length} alerts`);
    return { ok: true, score: mine?.score ?? null, report, persisted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "control run failed";
    if (db && runId) {
      await db.from("control_center_runs")
        .update({ status: "failed", report: message, finished_at: new Date().toISOString() })
        .eq("id", runId);
    }
    return { ok: false, report: message, persisted };
  }
}

export async function setControlPaused(paused: boolean): Promise<boolean> {
  const db = serviceDb();
  if (!db) return false;
  const { error } = await db.from("control_center_state")
    .upsert({ id: 1, paused, updated_at: new Date().toISOString() });
  if (!error) await recordChange("owner", paused ? "pause-scheduler" : "resume-scheduler", "Control Center scheduler");
  return !error;
}
