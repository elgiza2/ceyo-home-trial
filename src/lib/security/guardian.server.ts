import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/api/supabaseServerConfig";
import {
  buildFindings, buildReport, cairoParts, nextRunAt, scanForSecrets, scoreFindings,
  type AccessProbe, type HeaderProbe, type RlsProbe, type SecurityFinding, type SecurityMetrics,
} from "./guardian";

const HEADER_TARGETS = [
  { name: "Landing", url: "https://ceyo.si/" },
  { name: "Web app", url: "https://web.ceyo.si/" },
];
const CHECKED_HEADERS = [
  "strict-transport-security", "content-security-policy", "x-content-type-options",
  "referrer-policy", "permissions-policy", "x-frame-options",
];
/** Protected endpoints probed without credentials; anything <400 is a finding. */
const API_PROBES: { name: string; url: string; method: string }[] = [
  { name: "api:perf-guardian", url: "https://web.ceyo.si/api/perf-guardian", method: "GET" },
  { name: "api:security-guardian", url: "https://web.ceyo.si/api/security-guardian", method: "GET" },
  { name: "api:ceyo-chat", url: "https://web.ceyo.si/api/ceyo-chat", method: "POST" },
];
/** Sensitive paths that must never be publicly served with real content. */
const FILE_PROBES = [
  { name: "file:.env", url: "https://ceyo.si/.env", markers: ["KEY=", "SECRET=", "SUPABASE"] },
  { name: "file:.git/config", url: "https://ceyo.si/.git/config", markers: ["[core]", "repositoryformatversion"] },
  { name: "file:web/.env", url: "https://web.ceyo.si/.env", markers: ["KEY=", "SECRET=", "SUPABASE"] },
];
/** Private tables the anonymous key must not be able to read. */
const RLS_TABLES = [
  "provider_api_keys", "messages", "subscriptions", "profiles",
  "perf_guardian_runs", "security_guardian_runs",
];

function serviceDb(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CEYO_SERVICE_ROLE_KEY;
  const url = process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL || SUPABASE_URL;
  return key ? createClient(url, key, { auth: { persistSession: false } }) : null;
}

async function headerProbe(name: string, url: string): Promise<{ probe: HeaderProbe; body: string }> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": "CeyoSecurityGuardian/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    const headers: Record<string, string> = {};
    for (const key of CHECKED_HEADERS) {
      const value = res.headers.get(key);
      if (value) headers[key] = value.slice(0, 300);
    }
    return { probe: { name, url, status: res.status, headers, error: null }, body: await res.text() };
  } catch (error) {
    return {
      probe: { name, url, status: null, headers: {}, error: error instanceof Error ? error.message : "probe failed" },
      body: "",
    };
  }
}

async function accessProbe(name: string, url: string, method: string, markers: string[] = []): Promise<AccessProbe> {
  try {
    const res = await fetch(url, {
      method,
      redirect: "manual",
      headers: { "user-agent": "CeyoSecurityGuardian/1.0", "content-type": "application/json" },
      body: method === "POST" ? "{}" : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    const body = markers.length ? await res.text() : "";
    return {
      name, url, status: res.status,
      sensitiveMarker: res.status === 200 && markers.some((m) => body.includes(m)),
      error: null,
    };
  } catch (error) {
    return { name, url, status: null, sensitiveMarker: false, error: error instanceof Error ? error.message : "probe failed" };
  }
}

async function rlsProbes(): Promise<RlsProbe[]> {
  const anon = createClient(process.env.SUPABASE_URL || SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return Promise.all(
    RLS_TABLES.map(async (table) => {
      const { data, error } = await anon.from(table).select("id").limit(1);
      if (error) return { table, anonRows: 0, error: null }; // denied = protected
      return { table, anonRows: data?.length ?? 0, error: null };
    }),
  );
}

export async function collectMetrics(today: string): Promise<SecurityMetrics> {
  const [headerResults, access, rls, cors, httpRedirect, apiCache] = await Promise.all([
    Promise.all(HEADER_TARGETS.map((t) => headerProbe(t.name, t.url))),
    Promise.all([
      ...API_PROBES.map((p) => accessProbe(p.name, p.url, p.method)),
      ...FILE_PROBES.map((p) => accessProbe(p.name, p.url, "GET", p.markers)),
    ]),
    rlsProbes().catch(() =>
      RLS_TABLES.map((table) => ({ table, anonRows: null, error: "anon probe failed" })),
    ),
    fetch("https://web.ceyo.si/api/public/health", {
      headers: { origin: "https://evil.example", "user-agent": "CeyoSecurityGuardian/1.0" },
      signal: AbortSignal.timeout(15_000),
    })
      .then(
        (res) =>
          res.headers.get("access-control-allow-origin") === "*" &&
          res.headers.get("access-control-allow-credentials") === "true",
      )
      .catch(() => null),
    fetch("http://ceyo.si/", { redirect: "manual", signal: AbortSignal.timeout(15_000) })
      .then((res) => (res.headers.get("location") ?? "").startsWith("https://"))
      .catch(() => null),
    fetch("https://web.ceyo.si/api/security-guardian", {
      headers: { "user-agent": "CeyoSecurityGuardian/1.0" },
      signal: AbortSignal.timeout(15_000),
    })
      .then((res) => res.headers.get("cache-control") ?? "")
      .catch(() => null),
  ]);
  const secretFindings = headerResults.flatMap((r) =>
    r.body ? scanForSecrets(r.body, r.probe.url, today) : [],
  );
  return {
    headers: headerResults.map((r) => r.probe),
    access,
    rls,
    corsWildcardWithCredentials: cors,
    httpRedirectsToHttps: httpRedirect,
    apiCacheControl: apiCache,
    secretFindings,
    measuredAt: new Date().toISOString(),
  };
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
 * day is a no-op. Manual runs are recorded separately. Remediation runs are
 * audit + approval queue only: nothing risky is changed automatically.
 */
export async function runGuardian(args: {
  kind: "scheduled" | "manual-audit" | "manual-remediation";
}): Promise<GuardianRunResult> {
  const db = serviceDb();
  const { date: runDate, hour } = cairoParts();
  if (args.kind === "scheduled" && hour !== 4) {
    return { ok: true, skipped: `not 04:00 Africa/Cairo (hour ${hour})`, persisted: false };
  }
  if (db && args.kind === "scheduled") {
    const { data: state } = await db.from("security_guardian_state").select("paused").eq("id", 1).maybeSingle();
    if (state?.paused) return { ok: true, skipped: "scheduler paused", persisted: true };
  }

  let runId: string | undefined;
  let persisted = false;
  if (db) {
    const claim = {
      run_date: runDate, kind: args.kind, status: "running",
      ...(args.kind === "scheduled" ? { scheduled_date: runDate } : {}),
    };
    const { data, error } = await db.from("security_guardian_runs").insert(claim).select("id").single();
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
    const metrics = await collectMetrics(runDate);
    const findings = buildFindings(metrics, runDate);
    const score = scoreFindings(findings);
    const fixes: string[] = [];
    const report = buildReport({ runDate, kind: args.kind, status: "completed", score, metrics, findings, fixes });
    if (db && runId) {
      await db.from("security_guardian_runs").update({
        status: "completed", score, metrics, findings, fixes, report,
        finished_at: new Date().toISOString(),
      }).eq("id", runId);
    }
    return { ok: true, runId, score, report, persisted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "audit failed";
    if (db && runId) {
      await db.from("security_guardian_runs")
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
    db.from("security_guardian_state").select("paused").eq("id", 1).maybeSingle(),
    db.from("security_guardian_runs")
      .select("id,run_date,kind,status,score,metrics,findings,fixes,report,created_at,finished_at")
      .order("created_at", { ascending: false }).limit(30),
  ]);
  if (error) return base;
  return { nextRunAt: nextRunAt(), paused: !!state?.paused, runs: runs ?? [], persisted: true };
}

export async function setGuardianPaused(paused: boolean): Promise<boolean> {
  const db = serviceDb();
  if (!db) return false;
  const { error } = await db.from("security_guardian_state")
    .upsert({ id: 1, paused, updated_at: new Date().toISOString() });
  return !error;
}

/** Owner decision on a finding in the latest completed run (approval queue). */
export async function decideFinding(findingId: string, decision: "approved" | "rejected"): Promise<boolean> {
  const db = serviceDb();
  if (!db) return false;
  const { data: run } = await db.from("security_guardian_runs")
    .select("id,findings").eq("status", "completed")
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!run) return false;
  const findings = (run.findings as SecurityFinding[] | null) ?? [];
  if (!findings.some((f) => f.id === findingId)) return false;
  const updated = findings.map((f) => (f.id === findingId ? { ...f, status: decision } : f));
  const { error } = await db.from("security_guardian_runs")
    .update({ findings: updated, score: scoreFindings(updated) }).eq("id", run.id);
  return !error;
}
