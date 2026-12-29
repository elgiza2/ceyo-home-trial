import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Run = {
  id: string; run_date: string; kind: string; status: string;
  score: number | null; findings: { problem: string; evidence: string; risk: string; status: string }[] | null;
  fixes: string[] | null; report: string | null; created_at: string;
};
type Status = { nextRunAt: string; paused: boolean; runs: Run[]; persisted: boolean };

async function api(action?: string): Promise<Status & { report?: string }> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch("/api/perf-guardian", {
    method: action ? "POST" : "GET",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: action ? JSON.stringify({ action }) : undefined,
  });
  if (!res.ok) throw new Error(res.status === 403 ? "Owner account only. Sign in with the owner account." : `Request failed (${res.status})`);
  return res.json();
}

function GuardianPage() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [openReport, setOpenReport] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setStatus(await api()); setError(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Failed to load"); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const act = async (action: string) => {
    setBusy(action);
    try { await api(action); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Action failed"); }
    finally { setBusy(null); }
  };

  const latest = status?.runs[0];
  const btn = "rounded-full bg-neutral-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-40 dark:bg-white dark:text-neutral-900";
  const ghost = "rounded-full bg-neutral-100 px-4 py-2 text-sm font-medium disabled:opacity-40 dark:bg-neutral-800";

  return (
    <main className="mx-auto min-h-screen w-full max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Performance Guardian</h1>
      <p className="mt-2 text-sm text-neutral-500">
        Daily audit at 03:00 Africa/Cairo. Real measured values only.
      </p>
      {error && <p className="mt-6 rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">{error}</p>}
      {status && (
        <>
          <section className="mt-8 flex items-end justify-between rounded-3xl bg-neutral-50 p-6 dark:bg-neutral-900">
            <div>
              <p className="text-sm text-neutral-500">Overall performance score</p>
              <p className="mt-1 text-5xl font-semibold">{latest?.score ?? "—"}<span className="text-lg text-neutral-400">/100</span></p>
              <p className="mt-2 text-sm text-neutral-500">
                {latest ? `Last run ${new Date(latest.created_at).toLocaleString()} · ${latest.kind} · ${latest.status}` : "No runs yet"}
              </p>
              <p className="text-sm text-neutral-500">
                Scheduler {status.paused ? "paused" : "active"} · next {new Date(status.nextRunAt).toLocaleString()}
                {!status.persisted && " · history unavailable until the guardian migration is applied"}
              </p>
            </div>
          </section>

          <div className="mt-6 flex flex-wrap gap-2">
            <button className={btn} disabled={!!busy} onClick={() => act("run-audit")}>{busy === "run-audit" ? "Auditing…" : "Run Audit Now"}</button>
            <button className={btn} disabled={!!busy} onClick={() => act("run-optimize")}>{busy === "run-optimize" ? "Optimizing…" : "Run Optimization Now"}</button>
            {status.paused
              ? <button className={ghost} disabled={!!busy} onClick={() => act("resume")}>Resume Scheduler</button>
              : <button className={ghost} disabled={!!busy} onClick={() => act("pause")}>Pause Scheduler</button>}
          </div>

          {latest?.findings && latest.findings.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">Detected bottlenecks</h2>
              <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
                {latest.findings.map((f, i) => (
                  <li key={i} className="py-3 text-sm">
                    <span className="font-medium">{f.problem}</span>
                    <span className="text-neutral-500"> — {f.evidence} · {f.risk} risk · {f.status}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {latest?.fixes && latest.fixes.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">Automatic fixes applied</h2>
              <ul className="mt-3 space-y-2 text-sm text-neutral-600 dark:text-neutral-300">
                {latest.fixes.map((f, i) => <li key={i}>{f}</li>)}
              </ul>
            </section>
          )}

          <section className="mt-10">
            <h2 className="text-lg font-semibold">Daily audit history</h2>
            <ul className="mt-3 divide-y divide-neutral-100 dark:divide-neutral-800">
              {status.runs.map((run) => (
                <li key={run.id} className="py-3 text-sm">
                  <button className="flex w-full items-center justify-between text-left" onClick={() => setOpenReport(openReport === run.id ? null : run.id)}>
                    <span>{run.run_date} · {run.kind} · {run.status}</span>
                    <span className="font-medium">{run.score ?? "—"}/100</span>
                  </button>
                  {openReport === run.id && run.report && (
                    <pre className="mt-3 whitespace-pre-wrap rounded-2xl bg-neutral-50 p-4 text-xs leading-relaxed dark:bg-neutral-900">{run.report}</pre>
                  )}
                </li>
              ))}
              {status.runs.length === 0 && <li className="py-3 text-sm text-neutral-500">No audit runs recorded yet.</li>}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}

export const Route = createFileRoute("/performance-guardian")({
  component: GuardianPage,
  head: () => ({ meta: [{ title: "Performance Guardian — Ceyo" }, { name: "robots", content: "noindex" }] }),
});
