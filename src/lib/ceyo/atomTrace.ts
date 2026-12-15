/**
 * Atom trace: one registry of every Ceyo surface ("atom") plus a plain
 * diagnosis for a background task that did not arrive. Pure functions only —
 * the server collector lives in atomTrace.server.ts, the authenticated
 * route is /api/atom-trace?q=<word> (e.g. q=سمك traces the fish report).
 */
export const ATOMS = [
  { id: "site", label: "الموقع", checks: ["config-status", "landing", "pricing", "delete-account"] },
  { id: "app", label: "التطبيق", checks: ["android-shell", "play-billing", "push", "google-signin"] },
  { id: "agent", label: "الوكيل", checks: ["agent-loop", "tools", "memory", "background-jobs", "task-registry"] },
  { id: "ai", label: "الذكاء الاصطناعي", checks: ["provider-pool", "model-router", "failover", "usage-metering"] },
  { id: "voice", label: "الصوت", checks: ["livekit-agent", "gpt-live", "voice-turn", "hangup-on-request"] },
  { id: "jobs", label: "المهام", checks: ["queue", "lease", "checkpoint", "delivery-message", "push-notice"] },
  { id: "db", label: "قاعدة البيانات", checks: ["messages", "agent_jobs", "slo_events", "provider_api_keys"] },
  { id: "payments", label: "الدفع", checks: ["play-billing", "kashier", "subscriptions"] },
  { id: "integrations", label: "التكاملات", checks: ["composio", "telegram", "whatsapp"] },
] as const;

export type JobLike = {
  id: string; status: string; goal?: string; error?: string | null;
  created_at?: string; updated_at?: string; next_run_at?: string | null;
  lease_until?: string | null; notified_at?: string | null; kind?: string | null;
};

/** Only a RUNNING task occupies the user's slot. A waiting_user task is
 * paused for the user and must never block later tasks (that is how a
 * queued report silently never arrived). */
export function slotBlockers<T extends { status: string }>(rows: T[]): T[] {
  return rows.filter((r) => r.status === "running");
}

export type JobDiagnosis = { code: string; plain: string; stuck: boolean };

export function diagnoseJob(
  job: JobLike,
  siblings: JobLike[] = [],
  opts: { now?: number; deliveredMessage?: boolean } = {},
): JobDiagnosis {
  const now = opts.now ?? Date.now();
  const ageMin = job.updated_at ? (now - Date.parse(job.updated_at)) / 60_000 : 0;
  if (job.status === "completed")
    return opts.deliveredMessage === false
      ? { code: "completed_not_delivered", plain: "المهمة خلصت بس رسالة النتيجة موصلتش الشات", stuck: true }
      : { code: "completed", plain: "المهمة خلصت ووصلت", stuck: false };
  if (job.status === "failed")
    return { code: "failed", plain: `المهمة وقفت: ${job.error || "سبب غير مسجل"}`, stuck: true };
  if (job.status === "waiting_user")
    return { code: "waiting_user", plain: "المهمة مستنية ردك أو موافقتك", stuck: true };
  if (job.status === "running") {
    if (job.lease_until && Date.parse(job.lease_until) < now)
      return { code: "lease_expired", plain: "العامل وقف في النص والمهمة مستنية الاسترداد", stuck: true };
    return { code: "running", plain: "المهمة شغالة دلوقتي", stuck: ageMin > 10 };
  }
  if (job.status === "queued") {
    if (String(job.error || "").includes("providers_down"))
      return { code: "providers_down", plain: "كل مزودي الذكاء واقعين مؤقتًا والمهمة هتتعاد لوحدها", stuck: true };
    if (job.next_run_at && Date.parse(job.next_run_at) > now)
      return { code: "next_run_future", plain: "المهمة متجدولة لوقت جاي", stuck: false };
    const running = siblings.filter((s) => s.id !== job.id && s.status === "running");
    if (running.length)
      return { code: "queued_behind_running", plain: "المهمة في الطابور ورا مهمة شغالة", stuck: ageMin > 30 };
    const waiting = siblings.filter((s) => s.id !== job.id && s.status === "waiting_user");
    if (waiting.length)
      return { code: "queued_behind_waiting", plain: "المهمة كانت محجوبة ورا مهمة مستنية ردك — ده كان الخلل", stuck: true };
    if (ageMin > 2)
      return { code: "queued_no_trigger", plain: "المهمة في الطابور ومفيش حاجة قدامها: إشارة التشغيل أو المجدول موصلش", stuck: true };
    return { code: "queued", plain: "المهمة في الطابور وهتبدأ", stuck: false };
  }
  return { code: job.status, plain: `حالة المهمة: ${job.status}`, stuck: false };
}
