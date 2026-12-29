import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Module = {
  id: string; name: string; status: string; score: number | null;
  detail: string; lastRunAt: string | null; nextRunAt: string;
  findings: { problem: string; evidence: string; risk: string; status: string }[];
  fixes?: string[];
};
type Status = {
  modules: Module[];
  alerts: { key: string; severity: string; module: string; title: string; evidence: string }[];
  runs: { id: string; run_date: string; module: string; kind: string; status: string; score: number | null; report: string | null; created_at: string }[];
  changes: { id: string; created_at: string; actor: string; action: string; detail: string; approval_status: string }[];
  paused: boolean; persisted: boolean;
  overallStatus: string; overallScore: number | null;
  schedule: { id: string; name: string; cadence: string; window: string; nextRunAt: string; dashboard: string | null }[];
};

async function api(body?: { action: string; module?: string }): Promise<Status> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch("/api/control-center", {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(res.status === 403 ? "Owner account only. Sign in with the owner account." : `Request failed (${res.status})`);
  return res.json();
}

const STATUS_STYLE: Record<string, string> = {
  healthy: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  warning: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  critical: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  unknown: "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
  unavailable: "bg-neutral-200 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300",
};

function ControlCenterPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openReport, setOpenReport] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setStatus(await api()); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Failed to load"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const act = async (body: { action: string; module?: string }) => {
    setBusy(body.module ?? body.action);
    try { await api(body); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Action failed"); }
    finally { setBusy(null); }
  };

  const btn = "rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900";
  const ghost = "rounded-full bg-neutral-100 px-3 py-1.5 text-xs font-medium disabled:opacity-40 dark:bg-neutral-800";
  const pending = status?.modules.flatMap((m) =>
    m.findings.filter((f) => f.status === "pending-approval").map((f) => ({ module: m.name, ...f }))) ?? [];

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Ceyo Control Center</h1>
      <p className="mt-2 text-sm text-neutral-500">
        One place for every Guardian. Real data only — unknown is never shown as healthy.
      </p>
      {error && <p className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {status && (
        <>
          <section className="mt-8 rounded-3xl bg-neutral-50 p-6 dark:bg-neutral-900">
            <p className="text-sm text-neutral-500">Overall operational status</p>
            <p className="mt-1 text-4xl font-semibold capitalize">
              {status.overallStatus}
              <span className="ml-2 text-lg text-neutral-400">{status.overallScore == null ? "score not measured" : `${status.overallScore}/100`}</span>
            </p>
            <p className="mt-2 text-sm text-neutral-500">
              Scheduler {status.paused ? "paused" : "active"} (Africa/Cairo windows)
              {!status.persisted && " · history unavailable until the guardian migration is applied"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className={btn} disabled={!!busy} onClick={() => act({ action: "run", module: "control" })}>
                {busy === "control" ? "Running…" : "Run Consolidated Report Now"}
              </button>
              {status.paused
                ? <button className={ghost} disabled={!!busy} onClick={() => act({ action: "resume" })}>Resume Scheduler</button>
                : <button className={ghost} disabled={!!busy} onClick={() => act({ action: "pause" })}>Pause Scheduler</button>}
            </div>
          </section>

          {status.alerts.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">Centralized alerts</h2>
              <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {status.alerts.map((a) => (
                  <li key={a.key} className="py-3 text-sm">
                    <span className="font-medium">[{a.severity}] {a.title}</span>
                    <span className="text-neutral-500"> — {a.evidence}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-lg font-semibold">Guardians</h2>
            <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
              {status.modules.map((m) => (
                <li key={m.id} className="py-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium">{m.name}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLE[m.status] ?? STATUS_STYLE.unknown}`}>
                      {m.status}{m.score == null ? "" : ` · ${m.score}/100`}
                    </span>
                  </div>
                  <p className="mt-1 text-neutral-500">{m.detail}</p>
                  {(m.fixes?.length ?? 0) > 0 && (
                    <p className="mt-1 text-xs text-emerald-600 dark:text-emerald-400">
                      Safe fixes applied: {m.fixes!.join("; ")}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-neutral-400">
                    {m.lastRunAt ? `Last ${new Date(m.lastRunAt).toLocaleString()} · ` : "No verified run · "}
                    Next {new Date(m.nextRunAt).toLocaleString()}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button className={ghost} disabled={!!busy} onClick={() => act({ action: "run", module: m.id })}>
                      {busy === m.id ? "Running…" : "Run Now"}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {pending.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">Pending approvals</h2>
              <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {pending.map((f, i) => (
                  <li key={i} className="py-3 text-sm">
                    <span className="font-medium">{f.module}: {f.problem}</span>
                    <span className="text-neutral-500"> — {f.evidence} · {f.risk} risk</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-lg font-semibold">Unified schedule (Africa/Cairo)</h2>
            <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
              {status.schedule.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                  <span>{s.name}<span className="block text-xs text-neutral-400">{s.cadence}</span></span>
                  <span className="text-neutral-500">{s.window}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-10">
            <h2 className="text-lg font-semibold">Run history</h2>
            <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
              {status.runs.map((run) => (
                <li key={run.id} className="py-3 text-sm">
                  <button className="flex w-full items-center justify-between text-left" onClick={() => setOpenReport(openReport === run.id ? null : run.id)}>
                    <span>{run.run_date} · {run.module} · {run.kind} · {run.status}</span>
                    <span className="font-medium">{run.score == null ? "—" : `${run.score}/100`}</span>
                  </button>
                  {openReport === run.id && run.report && (
                    <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-neutral-50 p-4 text-xs leading-relaxed dark:bg-neutral-900">{run.report}</pre>
                  )}
                </li>
              ))}
              {status.runs.length === 0 && <li className="py-3 text-sm text-neutral-500">No runs recorded yet.</li>}
            </ul>
          </section>

          {status.changes.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">Change management</h2>
              <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {status.changes.map((c) => (
                  <li key={c.id} className="py-3 text-sm">
                    <span className="font-medium">{c.actor} · {c.action}</span>
                    <span className="text-neutral-500"> — {c.detail} · approval {c.approval_status} · {new Date(c.created_at).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}

export const Route = createFileRoute("/control-center")({
  component: ControlCenterPage,
  head: () => ({ meta: [{ title: "Control Center — Ceyo" }, { name: "robots", content: "noindex" }] }),
});
