import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/api/supabaseServerConfig";
import {
  buildFindings, buildReport, cairoParts, nextRunAt, scoreMetrics,
  type GuardianMetrics, type ProbeResult,
} from "./guardian";

const PROBES = [
  { name: "Landing", url: "https://ceyo.si/" },
  { name: "Pricing", url: "https://ceyo.si/pricing" },
  { name: "Web app", url: "https://web.ceyo.si/" },
  { name: "Health API", url: "https://web.ceyo.si/api/public/health" },
];
const PUBLIC_WARM = ["https://ceyo.si/", "https://ceyo.si/pricing"];

function serviceDb(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CEYO_SERVICE_ROLE_KEY;
  const url = process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL || SUPABASE_URL;
  return key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

async function probe(name: string, url: string): Promise<ProbeResult> {
  const started = performance.now();
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "accept-encoding": "br, gzip", "user-agent": "CeyoPerformanceGuardian/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    const ttfbMs = performance.now() - started;
    const body = await res.arrayBuffer();
    return {
      name, url, ok: res.status < 400, status: res.status,
      ttfbMs, totalMs: performance.now() - started, bytes: body.byteLength,
      cache: res.headers.get("cf-cache-status") || res.headers.get("x-vercel-cache"),
      encoding: res.headers.get("content-encoding"), error: null,
    };
  } catch (error) {
    return {
      name, url, ok: false, status: null, ttfbMs: null,
      totalMs: performance.now() - started, bytes: null, cache: null,
      encoding: null, error: error instanceof Error ? error.message : "probe failed",
    };
  }
}

/** Initial JS/CSS referenced by the landing HTML (real asset sizes via HEAD). */
async function assetSizes(htmlUrl: string): Promise<{ jsBytes: number | null; cssBytes: number | null }> {
  try {
    const res = await fetch(htmlUrl, { signal: AbortSignal.timeout(15_000) });
    const html = await res.text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    let js = 0, css = 0, seen = 0;
    for (const asset of [...new Set(assets)].slice(0, 40)) {
      const url = new URL(asset, htmlUrl).toString();
      const head = await fetch(url, { headers: { "accept-encoding": "br, gzip" }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
      const len = head ? (await head.arrayBuffer()).byteLength : 0;
      if (!len) continue;
      seen++;
      if (url.endsWith(".js")) js += len; else css += len;
    }
    return seen ? { jsBytes: js || null, cssBytes: css || null } : { jsBytes: null, cssBytes: null };
  } catch {
    return { jsBytes: null, cssBytes: null };
  }
}

async function dbProbe(db: SupabaseClient | null): Promise<{ dbMs: number | null; dbError: string | null }> {
  if (!db) return { dbMs: null, dbError: "service key missing on this deployment" };
  const started = performance.now();
  const { error } = await db.from("perf_guardian_runs").select("id", { head: true, count: "exact" }).limit(1);
  if (error) return { dbMs: null, dbError: `guardian table unavailable: ${error.message}` };
  return { dbMs: performance.now() - started, dbError: null };
}

export async function collectMetrics(db: SupabaseClient | null): Promise<GuardianMetrics> {
  const [probes, assets, dbResult] = await Promise.all([
    Promise.all(PROBES.map((p) => probe(p.name, p.url))),
    assetSizes("https://ceyo.si/"),
    dbProbe(db),
  ]);
  return { probes, ...assets, ...dbResult, measuredAt: new Date().toISOString() };
}

/** Safe, reversible optimization: warm the public-page edge cache, measure before/after. */
async function warmPublicCache(): Promise<string[]> {
  const fixes: string[] = [];
  for (const url of PUBLIC_WARM) {
    const before = await probe("warm-before", url);
    await fetch(url, { headers: { "user-agent": "CeyoPerformanceGuardian/1.0" }, signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const after = await probe("warm-after", url);
    if (before.ttfbMs != null && after.ttfbMs != null) {
      fixes.push(
        `Warmed edge cache for ${url}: TTFB ${Math.round(before.ttfbMs)}ms -> ${Math.round(after.ttfbMs)}ms (cache ${after.cache ?? "n/a"})`,
      );
    }
  }
  return fixes;
}

export type GuardianRunResult = {
  ok: boolean;
  skipped?: string;
  runId?: string;
  score?: number;
  report?: string;
  persisted: boolean;
};

/**
 * One audit cycle. Scheduled runs claim the Cairo date first (unique row =
 * distributed lock + duplicate prevention); a second scheduled call the same
 * day is a no-op. Manual runs are recorded separately.
 */
export async function runGuardian(args: {
  kind: "scheduled" | "manual-audit" | "manual-optimize";
}): Promise<GuardianRunResult> {
  const db = serviceDb();
  const { date: runDate, hour } = cairoParts();
  if (args.kind === "scheduled" && hour !== 3) {
    return { ok: true, skipped: `not 03:00 Africa/Cairo (hour ${hour})`, persisted: false };
  }
  if (db) {
    const { data: state } = await db.from("perf_guardian_state").select("paused").eq("id", 1).maybeSingle();
    if (args.kind === "scheduled" && state?.paused) {
      return { ok: true, skipped: "scheduler paused", persisted: true };
    }
  }

  let runId: string | undefined;
  let persisted = false;
  if (db) {
    const claim = {
      run_date: runDate, kind: args.kind, status: "running",
      ...(args.kind === "scheduled" ? { scheduled_date: runDate } : {}),
    };
    const { data, error } = await db.from("perf_guardian_runs").insert(claim).select("id").single();
    if (error) {
      if (args.kind === "scheduled" && /duplicate|unique/i.test(error.message)) {
        return { ok: true, skipped: "already ran today (duplicate prevented)", persisted: true };
      }
      // Table missing etc: audit still runs, persistence honestly reported off.
    } else {
      runId = data.id as string;
      persisted = true;
    }
  }

  try {
    let previous: GuardianMetrics | null = null;
    if (db && persisted) {
      const { data } = await db.from("perf_guardian_runs")
        .select("metrics").eq("status", "completed")
        .order("created_at", { ascending: false }).limit(1).maybeSingle();
      previous = (data?.metrics as GuardianMetrics | undefined) ?? null;
    }
    const metrics = await collectMetrics(db);
    const fixes = args.kind === "manual-audit" ? [] : await warmPublicCache();
    const findings = buildFindings(metrics, previous);
    const score = scoreMetrics(metrics);
    const report = buildReport({ runDate, kind: args.kind, status: "completed", score, metrics, findings, fixes });
    if (db && runId) {
      await db.from("perf_guardian_runs").update({
        status: "completed", score, metrics, findings, fixes, report,
        finished_at: new Date().toISOString(),
      }).eq("id", runId);
    }
    return { ok: true, runId, score, report, persisted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "audit failed";
    if (db && runId) {
      await db.from("perf_guardian_runs")
        .update({ status: "failed", report: message, finished_at: new Date().toISOString() })
        .eq("id", runId);
    }
    return { ok: false, runId, report: message, persisted };
  }
}

export async function guardianStatus() {
  const db = serviceDb();
  const base = { nextRunAt: nextRunAt(), paused: false, runs: [] as unknown[], persisted: false };
  if (!db) return base;
  const [{ data: state }, { data: runs, error }] = await Promise.all([
    db.from("perf_guardian_state").select("paused").eq("id", 1).maybeSingle(),
    db.from("perf_guardian_runs")
      .select("id,run_date,kind,status,score,metrics,findings,fixes,report,created_at,finished_at")
      .order("created_at", { ascending: false }).limit(30),
  ]);
  if (error) return base;
  return { nextRunAt: nextRunAt(), paused: !!state?.paused, runs: runs ?? [], persisted: true };
}

export async function setGuardianPaused(paused: boolean): Promise<boolean> {
  const db = serviceDb();
  if (!db) return false;
  const { error } = await db.from("perf_guardian_state")
    .upsert({ id: 1, paused, updated_at: new Date().toISOString() });
  return !error;
}
