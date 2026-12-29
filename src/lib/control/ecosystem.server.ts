import { GUARDIANS, nextRunAt, type Alert, type GuardianId, type HealthStatus } from "@/lib/guardians/registry";
import { httpProbe, tableCount } from "@/lib/guardians/shared.server";
import { overallScore, overallStatus, type ModuleResult } from "./center";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Autonomous Operations Ecosystem — internal daily guardians.
 *
 * Real probes only: aggregate table counts (never private content, never
 * secret values), public-surface HTTP/SEO checks, and the admin guard.
 * Anything without telemetry is reported unknown, never healthy.
 * Safe automatic recovery is limited to retrying a transient probe once
 * and warming public pages; everything destructive, paid, credential- or
 * auth-changing stays a pending-approval finding. Hamza receives the
 * consolidated report after those safe fixes (13:00 Africa/Cairo). */

type Finding = ModuleResult["findings"][number];

function base(id: GuardianId) {
  const def = GUARDIANS.find((g) => g.id === id)!;
  return { id, name: def.name, nextRunAt: nextRunAt(def.hour, def.minute) };
}

function scored(id: GuardianId, checks: (boolean | null)[], detail: string,
  findings: Finding[] = [], fixes: string[] = []): ModuleResult {
  const measured = checks.filter((c) => c !== null) as boolean[];
  if (!measured.length) {
    return { ...base(id), status: "unknown", score: null, detail, lastRunAt: null, findings, fixes };
  }
  const score = Math.round((measured.filter(Boolean).length / checks.length) * 100);
  const status: HealthStatus = score === 100 ? "healthy" : score >= 50 ? "warning" : "critical";
  return { ...base(id), status, score, detail, lastRunAt: new Date().toISOString(), findings, fixes };
}

async function counts(db: SupabaseClient | null, tables: string[]) {
  const rows = await Promise.all(tables.map(async (t) => [t, await tableCount(db, t)] as const));
  return new Map(rows);
}
const fmt = (m: Map<string, { count: number | null }>) =>
  [...m.entries()].map(([t, r]) => `${t} ${r.count ?? "not measured"}`).join(", ");
const readable = (m: Map<string, { count: number | null }>) =>
  [...m.values()].map((r) => (r.count === null ? null : true));

/** Jobs stuck in a running state for over 2h, and failures in the last 24h.
 * Count-only; schema differences report null instead of a fabricated zero. */
async function jobHealth(db: SupabaseClient | null, table: string) {
  if (!db) return { stuck: null as number | null, failed24h: null as number | null };
  const cutoff = new Date(Date.now() - 2 * 3600_000).toISOString();
  const dayAgo = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [stuck, failed] = await Promise.all([
    db.from(table).select("id", { head: true, count: "exact" })
      .in("status", ["running", "processing", "in_progress", "queued"]).lt("created_at", cutoff),
    db.from(table).select("id", { head: true, count: "exact" })
      .in("status", ["failed", "error"]).gte("created_at", dayAgo),
  ]);
  return {
    stuck: stuck.error ? null : (stuck.count ?? 0),
    failed24h: failed.error ? null : (failed.count ?? 0),
  };
}

async function fetchText(url: string): Promise<{ ok: boolean; status: number | null; text: string; recovered: boolean }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "CeyoGuardians/1.0" },
        signal: AbortSignal.timeout(15_000),
      });
      const text = (await res.text().catch(() => "")).slice(0, 400_000);
      if (res.status < 400) return { ok: true, status: res.status, text, recovered: attempt > 0 };
      if (attempt === 1) return { ok: false, status: res.status, text, recovered: false };
    } catch {
      if (attempt === 1) return { ok: false, status: null, text: "", recovered: false };
    }
  }
  return { ok: false, status: null, text: "", recovered: false };
}

export async function collectEcosystem(
  db: SupabaseClient | null,
): Promise<{ modules: ModuleResult[]; alerts: Alert[] }> {
  const alerts: Alert[] = [];
  const modules: ModuleResult[] = [];

  // Agent + multi-agent operations: queue health from real job tables.
  const [agentTables, agentJobs, longRuns, teamTasks] = await Promise.all([
    counts(db, ["agent_jobs", "long_runs", "team_tasks", "team_task_items", "bot_groups", "agent_routine_runs"]),
    jobHealth(db, "agent_jobs"), jobHealth(db, "long_runs"), jobHealth(db, "team_tasks"),
  ]);
  const stuck = [agentJobs.stuck, longRuns.stuck, teamTasks.stuck];
  const failed = [agentJobs.failed24h, longRuns.failed24h, teamTasks.failed24h];
  const agentFindings: Finding[] = [];
  const stuckTotal = stuck.every((v) => v === null) ? null : stuck.reduce<number>((s, v) => s + (v ?? 0), 0);
  const failedTotal = failed.every((v) => v === null) ? null : failed.reduce<number>((s, v) => s + (v ?? 0), 0);
  if (stuckTotal !== null && stuckTotal > 0) agentFindings.push({
    problem: `${stuckTotal} agent/team jobs stuck >2h`, evidence: "agent_jobs/long_runs/team_tasks status+age",
    risk: "high", status: "pending-approval",
  });
  modules.push(scored("agent-ops",
    [...readable(agentTables), stuckTotal === null ? null : stuckTotal === 0,
     failedTotal === null ? null : failedTotal === 0],
    `${fmt(agentTables)}; stuck>2h ${stuckTotal ?? "not measured"}, failed 24h ${failedTotal ?? "not measured"} (aggregates only; task success needs execution evidence, not agent claims)`,
    agentFindings));
  if (stuckTotal) alerts.push({
    key: "agent-ops:stuck", severity: "high", module: "Agent Operations",
    title: "Stuck agent jobs", evidence: `${stuckTotal} jobs running/queued over 2h`,
  });

  // Cloud computer + browser use + resources.
  const [cloudTables, computerJobs, browserJobs, health] = await Promise.all([
    counts(db, ["computer_tasks", "agent_sandboxes", "desktop_devices", "agent_browser_tasks",
      "agent_browser_contexts", "agent_browser_usage", "slo_events"]),
    jobHealth(db, "computer_tasks"), jobHealth(db, "agent_browser_tasks"),
    httpProbe("https://web.ceyo.si/api/public/health"),
  ]);
  const cloudStuck = [computerJobs.stuck, browserJobs.stuck].every((v) => v === null)
    ? null : (computerJobs.stuck ?? 0) + (browserJobs.stuck ?? 0);
  modules.push(scored("cloud-browser",
    [health.ok, ...readable(cloudTables), cloudStuck === null ? null : cloudStuck === 0],
    `health HTTP ${health.status ?? health.error}; ${fmt(cloudTables)}; stuck computer/browser tasks ${cloudStuck ?? "not measured"}. Live desktop interaction (mouse/keyboard/screenshot) is not exercised from this probe and is not claimed.`,
    cloudStuck ? [{
      problem: `${cloudStuck} computer/browser tasks stuck >2h`, evidence: "computer_tasks/agent_browser_tasks",
      risk: "high", status: "pending-approval",
    }] : []));

  // Sandbox/isolation + tools: admin guard must reject anonymous callers,
  // tool inventory from MCP tables (counts only, no permissions granted).
  const [toolTables, adminGuard] = await Promise.all([
    counts(db, ["mcp_connections", "mcp_call_log", "mcp_tool_approvals", "agent_sandboxes", "vault_items"]),
    httpProbe("https://web.ceyo.si/api/control-center"),
  ]);
  const guardOk = adminGuard.status === 401 || adminGuard.status === 403;
  modules.push(scored("sandbox-tools",
    [guardOk, ...readable(toolTables)],
    `anonymous admin API HTTP ${adminGuard.status ?? adminGuard.error} (must be 401/403); ${fmt(toolTables)}. Cross-user/prompt-injection attack tests run only in isolated environments and are not claimed here.`,
    guardOk ? [] : [{
      problem: "Admin API not rejecting anonymous callers", evidence: `HTTP ${adminGuard.status}`,
      risk: "critical", status: "open",
    }]));
  if (!guardOk) alerts.push({
    key: "sandbox-tools:admin-guard", severity: "critical", module: "Sandbox & Tools",
    title: "Admin guard open", evidence: `HTTP ${adminGuard.status ?? adminGuard.error}`,
  });

  // Memory + evaluation: memory stores readable (counts only, no content,
  // no cross-user exposure); evaluation datasets are not wired to a live
  // runner in-app, so quality is unknown rather than invented.
  const memoryTables = await counts(db,
    ["agent_memories", "agent_memory", "bot_group_memories", "computer_memory"]);
  const memoryModule = scored("memory-eval", readable(memoryTables),
    `${fmt(memoryTables)} (counts only; memory content never read into reports). AI evaluation (Arabic/English quality, hallucination, tool selection) has no live in-app runner connected yet — unknown, not scored.`);
  if (memoryModule.status === "healthy") memoryModule.status = "warning";
  memoryModule.findings.push({
    problem: "AI evaluation runner not connected", evidence: "no eval results table/runner in app",
    risk: "medium", status: "pending-approval",
  });
  modules.push(memoryModule);

  // Providers: configured provider names + active rows only. Secret values
  // are never selected. No paid usage is increased automatically.
  let providerDetail = "provider table not readable on this deployment";
  let providerChecks: (boolean | null)[] = [null, health.ok];
  if (db) {
    const { data, error } = await db.from("provider_api_keys")
      .select("provider,status").limit(500);
    if (!error && data) {
      const names = [...new Set(data.map((r) => String((r as { provider?: unknown }).provider ?? "unknown")))];
      const active = data.filter((r) => String((r as { status?: unknown }).status ?? "") === "active").length;
      providerDetail = `configured providers: ${names.join(", ") || "none"}; active key rows ${active}/${data.length} (names/counts only, values never read); health HTTP ${health.status ?? health.error}. Latency/TTFT per provider not measured here.`;
      providerChecks = [names.length > 0, active > 0, health.ok];
    }
  }
  modules.push(scored("providers", providerChecks, providerDetail));

  // SEO technical: real robots/sitemap/canonical/meta/hreflang/JSON-LD.
  const [robots, sitemap, home, pricing] = await Promise.all([
    fetchText("https://ceyo.si/robots.txt"),
    fetchText("https://ceyo.si/sitemap.xml"),
    fetchText("https://ceyo.si/"),
    fetchText("https://ceyo.si/pricing"),
  ]);
  const seoFixes: string[] = [];
  for (const [name, r] of [["robots.txt", robots], ["sitemap.xml", sitemap], ["home", home], ["pricing", pricing]] as const) {
    if (r.recovered) seoFixes.push(`transient ${name} probe failure recovered on safe retry`);
  }
  const sitemapUrls = (sitemap.text.match(/<loc>/g) ?? []).length;
  const has = (re: RegExp, text: string) => re.test(text);
  const seoChecks: (boolean | null)[] = [
    robots.ok, sitemap.ok && sitemapUrls > 0, home.ok, pricing.ok,
    has(/rel=["']canonical["']/i, home.text),
    has(/<title>[^<]{5,}<\/title>/i, home.text),
    has(/name=["']description["']/i, home.text),
    has(/application\/ld\+json/i, home.text),
    has(/hreflang=/i, home.text),
  ];
  const seoFindings: Finding[] = [];
  const seoLabels = ["robots.txt", "sitemap with URLs", "home 200", "pricing 200", "canonical",
    "title", "meta description", "JSON-LD structured data", "hreflang"];
  seoChecks.forEach((ok, i) => {
    if (ok === false) seoFindings.push({
      problem: `SEO check failing: ${seoLabels[i]}`, evidence: "ceyo.si live response",
      risk: "medium",
      // robots/canonical/URL-structure changes need Hamza's approval.
      status: ["robots.txt", "canonical", "hreflang"].includes(seoLabels[i]) ? "pending-approval" : "open",
    });
  });
  modules.push(scored("seo-technical", seoChecks,
    `robots ${robots.status ?? "fail"}, sitemap ${sitemap.status ?? "fail"} (${sitemapUrls} URLs), home ${home.status ?? "fail"}, pricing ${pricing.status ?? "fail"}; canonical/title/description/JSON-LD/hreflang checked on live HTML. No mass-generated pages are produced.`,
    seoFindings, seoFixes));

  // SEO intelligence: only what the live site proves. Search Console,
  // backlinks, rankings and AI-search visibility are unknown until those
  // sources are connected — never fabricated, no backlink purchases.
  const titles = [home.text, pricing.text].map((t) => /<title>([^<]+)<\/title>/i.exec(t)?.[1]?.trim() ?? "");
  const duplicateTitle = titles[0] !== "" && titles[0] === titles[1];
  const intelModule = scored("seo-intelligence",
    [sitemapUrls > 0, !duplicateTitle, titles.every(Boolean)],
    `sitemap URLs ${sitemapUrls}; home/pricing titles ${duplicateTitle ? "DUPLICATED" : "distinct"}. Keyword rankings, Search Console clicks/impressions, backlinks, competitor and AI-search visibility: not connected — unknown, not invented.`,
    [{
      problem: "Search Console / backlink / ranking sources not connected",
      evidence: "no GSC or backlink integration in app", risk: "medium", status: "pending-approval",
    },
    ...(duplicateTitle ? [{
      problem: "Duplicate title on home and pricing", evidence: titles[0], risk: "low", status: "open",
    }] : [])]);
  if (intelModule.status === "healthy") intelModule.status = "warning";
  modules.push(intelModule);

  // Consolidated ecosystem report module (13:00, after safe fixes).
  const eco: ModuleResult = {
    ...base("ecosystem"),
    status: overallStatus(modules), score: overallScore(modules),
    detail: "consolidated from the ecosystem modules above; report is sent after safe fixes, pending approvals listed separately",
    lastRunAt: new Date().toISOString(), findings: [],
    fixes: modules.flatMap((m) => m.fixes ?? []),
  };
  modules.push(eco);
  return { modules, alerts };
}
