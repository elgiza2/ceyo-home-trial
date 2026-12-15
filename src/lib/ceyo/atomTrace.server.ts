import { ATOMS, diagnoseJob, type JobLike } from "./atomTrace";
import { promiseTimeout } from "./promiseTimeout";
import { configStatus } from "@/routes/api/public/config-status";

/** Per-query budget: the diagnostic must answer even when the thing it
 * diagnoses is a hung database — one stuck query degrades to a named
 * error in `errors`, the rest of the trace still returns. */
export const ATOM_TRACE_QUERY_TIMEOUT_MS = 8_000;

type TraceResult = { data: any; error?: { message: string } | null };
const bounded = (label: string, query: PromiseLike<TraceResult>): Promise<TraceResult> =>
  promiseTimeout(Promise.resolve(query), ATOM_TRACE_QUERY_TIMEOUT_MS, `${label} query timed out`)
    .catch((error) => ({ data: null, error: { message: error instanceof Error ? error.message : String(error) } }));

/** Owner-scoped atom inspection. Never returns secret values: provider rows
 * are counted by provider+status only, settings are present/absent only. */
export async function collectAtomTrace(db: any, userId: string, query: string) {
  const q = query.trim().slice(0, 80);
  const like = `%${q.replace(/[%_]/g, "")}%`;
  const [jobsRes, recentRes, msgsRes, providersRes, sloRes] = await Promise.all([
    bounded("matching jobs", q
      ? db.from("agent_jobs").select("id,status,goal,error,kind,created_at,updated_at,next_run_at,lease_until,notified_at,conversation_id,bot_id")
          .eq("user_id", userId).ilike("goal", like).order("created_at", { ascending: false }).limit(10)
      : Promise.resolve({ data: [] })),
    bounded("recent jobs", db.from("agent_jobs").select("id,status,goal,error,kind,created_at,updated_at,next_run_at,lease_until")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(20)),
    bounded("matching messages", q
      ? db.from("messages").select("id,role,content,created_at,conversation_id")
          .eq("user_id", userId).ilike("content", like).order("created_at", { ascending: false }).limit(10)
      : Promise.resolve({ data: [] })),
    bounded("providers", db.from("provider_api_keys").select("provider,status").limit(500)),
    bounded("slo", db.from("slo_events").select("event,ok,duration_ms,created_at")
      .eq("user_id", userId).order("created_at", { ascending: false }).limit(20)),
  ]);
  const siblings: JobLike[] = recentRes.data ?? [];
  const delivered = new Set((msgsRes.data ?? []).map((m: any) => m.id));
  const traced = (jobsRes.data ?? []).map((job: any) => ({
    ...job,
    goal: String(job.goal ?? "").slice(0, 300),
    diagnosis: diagnoseJob(job, siblings, { deliveredMessage: delivered.has(job.id) }),
  }));
  const byStatus: Record<string, number> = {};
  for (const j of siblings) byStatus[j.status] = (byStatus[j.status] ?? 0) + 1;
  const providers: Record<string, Record<string, number>> = {};
  for (const r of providersRes.data ?? []) {
    providers[r.provider] ??= {};
    providers[r.provider][r.status] = (providers[r.provider][r.status] ?? 0) + 1;
  }
  return {
    query: q,
    atoms: ATOMS,
    config: configStatus(process.env),
    tracedJobs: traced,
    recentJobsByStatus: byStatus,
    recentJobs: siblings.map((j: any) => ({ ...j, goal: String(j.goal ?? "").slice(0, 160), diagnosis: diagnoseJob(j, siblings) })),
    matchingMessages: (msgsRes.data ?? []).map((m: any) => ({ ...m, content: String(m.content ?? "").slice(0, 300) })),
    providers,
    slo: sloRes.data ?? [],
    errors: [jobsRes.error, recentRes.error, msgsRes.error, providersRes.error, sloRes.error]
      .filter(Boolean).map((e: any) => String(e.message ?? e)),
  };
}
