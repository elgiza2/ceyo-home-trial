/**
 * Phase 2 — task reliability, pure logic (no DB, no server imports).
 *
 * The rules this module encodes, so every surface (chat, group, Telegram,
 * voice, background slices) behaves the same way:
 *
 * 1. An action request is detected by the SERVER from the user's own words,
 *    never left to the model deciding to register a task. Short immediate
 *    asks stay lightweight: they are recorded, but no extra bot messages
 *    are posted for them.
 * 2. The bot itself updates the user in the same chat: a short natural
 *    message when a long/queued task actually starts, at real milestones
 *    only, and when it finishes, fails, waits, or is cancelled. No step
 *    narration, no theatrics, no repetition (deterministic message ids).
 * 3. A completion claim ("خلصت" / "done") must be backed by the tool
 *    ledger — the record of tools that actually ran and their outcomes.
 *    A claim with no successful evidence is rejected/held, and the final
 *    done / not-done report is built from the ledger, not model memory.
 * 4. Failures are always explicit and in plain words: what happened, a
 *    human reason (never raw codes), and a retry/alternative when one
 *    exists. Nothing fails silently.
 * 5. waiting_user, cancellation and resume are recognised from the user's
 *    reply deterministically; sensitive approvals stay approval cards.
 * 6. A second task while one is running is queued (priority, then FIFO),
 *    never swallowed and never run over the first.
 */
import { isExplicitNoFile, isFileRequest, looksLikeActionRequest, wantsCalculation, wantsCodeRun, wantsRoutine } from "./selfHealing";

export type TaskSource = "chat" | "group" | "telegram" | "xchat" | "voice" | "background" | "routine";
export type TaskKind = "quick" | "long" | "background";
export type TaskUpdateKind =
  | "started" | "milestone" | "queued" | "waiting" | "completed"
  | "completed_partial" | "failed" | "cancelled" | "resumed";

export const isArabicText = (text: string) => /[\u0600-\u06FF]/.test(text || "");
export type TaskLang = "ar" | "en";
export const taskLang = (text: string): TaskLang => (isArabicText(text) ? "ar" : "en");

/* ------------------------------------------------------------------ */
/* 1. Detecting an action request from the user's own words            */
/* ------------------------------------------------------------------ */

const BACKGROUND_ASK =
  /(في الخلفية|خلفية|اقفل التطبيق|هقفل|سيبه شغال|خليه شغال|كمل لوحدك|اشتغل لوحدك|background|close the app|keep working|work on it while)/i;
const LONG_HINT =
  /(بحث شامل|دراسة|تقرير كامل|مشروع|موقع كامل|تطبيق كامل|خطة كاملة|كل|جميع|قائمة كاملة|مقارنة شاملة|حلل كل|راجع كل|full report|deep research|entire|complete (?:plan|website|app|report)|build (?:me )?(?:a|an|the) (?:website|app|store|bot|system))/i;
const URGENT = /(عاجل|ضروري|بسرعة|دلوقتي حالا|حالاً|مستعجل|urgent|asap|right now|immediately)/i;

/** The user is asking to stop/cancel work, in plain words. */
export function looksLikeCancelRequest(text: string): boolean {
  const t = (text || "").trim();
  if (!t || t.length > 120) return false;
  return /^(?:لو سمحت\s*)?(?:وقفها|وقفه|وقف|وقّف|أوقفها|أوقفه|أوقف|اوقفها|اوقف|إيقاف|ايقاف|الغيها|الغيه|الغي|إلغي|الغِ|إلغاء|كنسلها|كنسل|بطل|أجلها|اجلها|خلاص وقف|وقف المهمة|الغي المهمة|وقف الشغل)(?:\s|$|[.!؟?،,])/.test(t)
    || /^(?:stop|cancel|abort|pause|never ?mind|forget it)\b/i.test(t)
    || /(?:وقف|أوقف|اوقف|إيقاف|ايقاف|الغي|إلغي|إلغاء|كنسل|أجل|اجل)\s+(?:المهمة|المهمه|الشغل|اللي شغال|ده|دي|القديمة|القديمه)/.test(t)
    || /(?:المهمة|المهمه)\s+(?:القديمة|القديمه)/.test(t) && /(?:وقف|الغي|إلغي|كنسل|بطل)/.test(t)
    || /\b(?:stop|cancel|pause)\s+(?:the\s+)?(?:task|job|work|it|that)\b/i.test(t);
}

/**
 * The user asks for THIS task to go first ("دي الأول" / "do this first").
 * Exported for the task registry, which bumps the named task's priority;
 * the reordering itself stays internal and is never announced as a queue.
 */
export function looksLikePrioritizeRequest(text: string): boolean {
  const t = (text || "").trim();
  if (!t || t.length > 120) return false;
  return /(?:اعمل|خلّي|خلي|قدم|قدّم)?\s*(?:دي|ده|المهمة دي)\s*(?:هي\s*)?(?:الأول|الاول|أول حاجة|اول حاجة)/.test(t)
    || /^(?:قدمها|قدّمها|قدم دي|قدّم دي|خليها الأول|خليها الاول|اعمل دي الأول|اعمل دي الاول|دي الأول|دي الاول)(?:\s|$|[.!؟?،,])/.test(t)
    || /\b(?:do this (?:one )?first|prioritize this|prioritise this|make this (?:the )?first|this one first)\b/i.test(t);
}

/** The user explicitly says continue/resume (needed to acknowledge unknown effects). */
export function looksLikeResumeRequest(text: string): boolean {
  const t = (text || "").trim();
  if (!t || t.length > 120) return false;
  return /^(?:كملها|كمله|كمل|كمّل|كمل الشغل|استأنف|استئناف|خلصت|تمام كمل|ايوه كمل|أيوه كمل)(?:\s|$|[.!؟?،,])/.test(t)
    || /^(?:continue|resume|go ahead|carry on|done,? continue)\b/i.test(t);
}

export interface ActionDetection {
  isAction: boolean;
  kind: TaskKind;
  urgent: boolean;
  /** Higher runs first among queued tasks; FIFO breaks ties. */
  priority: number;
  cancel: boolean;
  resume: boolean;
}

/**
 * Server-side detection: is this message asking for something to be DONE?
 * Pure conversation/questions are not tasks. Cancel/resume control
 * messages are flagged separately and never registered as new tasks.
 */
export function detectActionRequest(text: string): ActionDetection {
  const t = (text || "").trim();
  const cancel = looksLikeCancelRequest(t);
  const resume = looksLikeResumeRequest(t);
  const isAction = !cancel && !resume && looksLikeActionRequest(t);
  const kind: TaskKind = BACKGROUND_ASK.test(t) ? "background" : LONG_HINT.test(t) || t.length > 600 ? "long" : "quick";
  const urgent = URGENT.test(t);
  return { isAction, kind, urgent, priority: urgent ? 10 : 0, cancel, resume };
}

/** Queue order: priority first, then oldest first. Never reorders the running task. */
export function compareQueuedTasks(
  a: { priority?: number | null; created_at?: string | null },
  b: { priority?: number | null; created_at?: string | null },
): number {
  const byPriority = (b.priority ?? 0) - (a.priority ?? 0);
  if (byPriority) return byPriority;
  return String(a.created_at ?? "").localeCompare(String(b.created_at ?? ""));
}

/* ------------------------------------------------------------------ */
/* 2. Bot update messages (same chat, short, natural, no narration)    */
/* ------------------------------------------------------------------ */

/**
 * The bot's own short update for a task event, in the user's language.
 * Deliberately plain: what is happening to THEIR thing, never tool/step
 * narration. `detail` refines waiting/failure reasons.
 */
export function botTaskUpdateText(kind: TaskUpdateKind, lang: TaskLang, detail = ""): string {
  const ar = lang === "ar";
  switch (kind) {
    case "started":
      return ar ? "بدأت فيها دلوقتي، وهقولك أول ما أوصل لحاجة مهمة." : "I’ve started on it now — I’ll tell you as soon as there’s something worth reporting.";
    case "milestone":
      return ar ? "تقدمت فيها ولسه مكمل، هبعتلك النتيجة أول ما تخلص." : "Making good progress and still going — I’ll send the result as soon as it’s ready.";
    case "queued":
      // Internal queueing is silent: a plain got-it, no queue/order words.
      return ar
        ? "تمام، وصلتني وهعملها لك، وهقولك أول ما تخلص. لو عايز تلغيها قولي «الغيها»."
        : "Got it — I’ll get it done and tell you as soon as it’s ready. Say “cancel it” if you want to drop it.";
    case "resumed":
      return ar ? "تمام، بكمل من نفس النقطة اللي وقفت عندها." : "Okay, picking it back up from exactly where it stopped.";
    case "cancelled":
      return ar ? "تمام، وقفتها ومش هكمل فيها. لو عايز نبدأها تاني قولي." : "Done — I’ve stopped it and won’t continue. Tell me if you want to start it again.";
    case "completed":
      return ar ? "خلصت، النتيجة جاهزة فوق." : "All done — the result is ready above.";
    case "completed_partial":
      return ar
        ? "وصلت لحد الوقت/المحاولات المسموح قبل ما تخلص كلها، فبعتلك اللي تم فعلًا فوق ووضحت اللي لسه ناقص. لو عايز أكمل الباقي قولي «كمل» وهبدأ من نفس النقطة."
        : "I hit the time/attempt limit before finishing everything, so I sent what actually got done above and marked what’s left. Say “continue” and I’ll pick up the rest from the same point.";
    case "waiting": {
      if (detail.startsWith("unknown_effect")) {
        return ar
          ? "وقفت قبل ما أكرر خطوة ممكن تكون حصلت فعلًا، عشان ما تحصلش مرتين. راجع النتيجة، ولو تمام قولي «كمل» وهكمل من نفس النقطة، أو «الغيها» وأوقفها خالص."
          : "I paused before repeating a step that may already have happened, so it doesn’t happen twice. Review the result, then say “continue” and I’ll pick up from the same point, or “cancel it” to stop it for good.";
      }
      if (detail === "browser" || detail === "login") {
        return ar
          ? "محتاجك تسجل دخول أو تأكد حاجة بنفسك عشان أكمل. افتح المحادثة وكمل الخطوة، وبعدها قولي «خلصت» وهكمل لوحدي. لو عايز تلغيها قولي «الغيها»."
          : "I need you to sign in or confirm something yourself so I can continue. Open the chat, finish that step, then tell me “done” and I’ll continue on my own. Say “cancel it” to drop it.";
      }
      if (detail === "approval" || detail === "request_integration_action" || detail === "connect_app") {
        return ar
          ? "وقفت عند خطوة محتاجة موافقتك، هتلاقي بطاقة الموافقة في المحادثة. وافق أو ارفض من البطاقة وهكمل على حسب اختيارك، أو قولي «الغيها»."
          : "I stopped at a step that needs your approval — the approval card is in the chat. Approve or decline on the card and I’ll continue accordingly, or say “cancel it”.";
      }
      if (detail === "providers_down") {
        return ar
          ? "حصل عطل مؤقت في الخدمة، فالمهمة واقفة دلوقتي وهتكمل لوحدها أول ما الخدمة ترجع، من نفس النقطة. لو عايز تلغيها قولي «الغيها»."
          : "There’s a temporary service outage, so this task is paused and will continue on its own from the same point once the service is back. Say “cancel it” to drop it.";
      }
      if (detail === "quota") {
        return ar
          ? "وصلت لحد استخدام النهارده، فهتقف وتكمل لوحدها بكرة من نفس النقطة. لو عايز تلغيها قولي «الغيها»."
          : "I reached today’s usage limit, so this will pause and continue on its own tomorrow from the same point. Say “cancel it” to drop it.";
      }
      return ar
        ? "وقفت ومستني ردك عشان أكمل صح. رد عليا هنا وهكمل من نفس النقطة، أو قولي «الغيها» وأوقفها."
        : "I’ve paused and I’m waiting for your reply so I continue correctly. Answer here and I’ll pick up from the same point, or say “cancel it” to stop it.";
    }
    case "failed":
      return friendlyFailureText(detail, lang);
  }
}

/**
 * Plain-words failure: a human reason, no raw codes/stack/provider text,
 * and a retry/alternative offer. Never silent, never technical.
 */
export function friendlyFailureText(detail: string, lang: TaskLang): string {
  const ar = lang === "ar";
  const d = String(detail || "");
  const reason = /quota|insufficient|402|usage limit|daily/i.test(d)
    ? ar ? "رصيد الاستخدام خلص دلوقتي" : "today’s usage ran out"
    : /429|overloaded|rate/i.test(d)
      ? ar ? "الخدمة مضغوطة دلوقتي" : "the service is overloaded right now"
      : /timeout|timed out|took longer|deadline|time limit/i.test(d)
        ? ar ? "خدت وقت أطول من المسموح ووقفت قبل ما تخلص" : "it took longer than allowed and stopped before finishing"
        : /network|fetch failed|connection|econn|socket/i.test(d)
          ? ar ? "الاتصال وقع في النص" : "the connection dropped midway"
          : /not configured|unavailable|not available/i.test(d)
            ? ar ? "الخدمة اللي محتاجها مش متاحة دلوقتي" : "the service it needs isn’t available right now"
            : ar ? "حصلت مشكلة عندي في النص" : "something went wrong on my side midway";
  return ar
    ? `معلش، دي ما خلصتش: ${reason}. اللي تم فعلًا محفوظ ومش هيتكرر. قول «حاول تاني» وهعيد المحاولة من نفس النقطة، أو قولي طريقة تانية تحب نجربها.`
    : `Sorry, this didn’t finish: ${reason}. Whatever already got done is saved and won’t be repeated. Say “try again” and I’ll retry from the same point, or tell me another way you’d like to try.`;
}

/**
 * Deterministic UUID for a bot task-update message, so posting the same
 * update twice (crash, retry, two ticks) lands as ONE message in the chat.
 */
export function taskUpdateMessageId(jobId: string, kind: string, discriminator = ""): string {
  const input = `${jobId}:${kind}:${discriminator}`;
  // cyrb53 twice with different seeds -> 106 bits, formatted as a UUID.
  const hash = (seed: number) => {
    let h1 = 0xdeadbeef ^ seed;
    let h2 = 0x41c6ce57 ^ seed;
    for (let i = 0; i < input.length; i++) {
      const ch = input.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return [h2 >>> 0, h1 >>> 0];
  };
  const [a, b] = hash(0);
  const [c, d] = hash(0x9e3779b9);
  const hex = [a, b, c, d].map((n) => n.toString(16).padStart(8, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

/* ------------------------------------------------------------------ */
/* 3. Tool ledger + completion gate                                    */
/* ------------------------------------------------------------------ */

export type EvidenceCategory =
  | "send" | "publish" | "book" | "file" | "action" | "search" | "calculate" | "generic";

export interface ToolRecord {
  name: string;
  status: "ok" | "error";
  /**
   * Semantic evidence verdict from the tool RESULT (classifyToolResult).
   * Absent on legacy records (name+status only): those count by status.
   * Present and false = the tool "ran" but its result says nothing
   * actually happened (JSON failure, approval card, blocked page, ...).
   */
  evidence?: boolean;
  category?: EvidenceCategory;
}

/** Tools that are conversation plumbing, not evidence work happened. */
const NON_EVIDENCE_TOOLS = new Set(["ask_user", "update_plan", "find_tools", "find_skills", "load_skill", "start_background_task", "start_long_task"]);

/** What kind of real-world effect a tool's success can prove. */
export function toolEvidenceCategory(name: string): EvidenceCategory {
  const n = String(name || "").toLowerCase();
  if (/^(send_thing|message_person|dispatch_webhook|phone_call|call_user)$/.test(n) || /^(send|message)_/.test(n)) return "send";
  if (/^(publish_website|host_telegram_bot)$/.test(n) || /^(publish|deploy|post)_/.test(n)) return "publish";
  if (/^(book|reserve|order|buy|purchase)_/.test(n) || /^(book|reserve)$/.test(n)) return "book";
  if (/^(save_file|export_file|generate_pdf|generate_image|create_document)$/.test(n)) return "file"; // file_editor/run_code only write the sandbox — not Library evidence (Dec 28)
  if (n === "calculate") return "calculate";
  if (/^(web_search|news_search|read_url|read_file|read_vault|list_|find_|get_|fetch_|search_|wikipedia|weather|news_feed|deep_research|github_search|stackoverflow_search|arxiv_search|hacker_news|dictionary|exchange_rate|crypto_price|current_time|qr_code|wallet_overview|book_search|air_quality|country_info|public_holidays|web_archive|ip_lookup|dns_lookup|package_info|github_repo)/.test(n)) return "search";
  // Acting on the world (connected apps, sites, code, desktop): a real
  // success here can prove a send/publish/book/file claim.
  if (/^(request_integration_action|browser|run_code|http_request|desktop_command|delegate_to_bot|create_|update_|delete_|set_|assign_|forget|remember|wallet_propose_)/.test(n)) return "action";
  return "generic";
}

const FALSE_FLAGS = ["saved", "executed", "sent", "published", "booked", "success", "ok", "updated", "deleted", "delegated", "created", "done"];
const BLOCKED_PAGE =
  /(just a moment\.\.\.|attention required|access denied|you don'?t have permission to access|verify you are (?:a )?human|are you a robot|enable javascript and cookies|captcha|request blocked|403 forbidden|status 403|sign in to continue|login required)/i;
const DISABLED_TOOL =
  /\b(tool (?:is )?(?:disabled|not available|unknown)|unknown tool|not allowed to use|permission denied|action denied|denied by (?:the )?user|is disabled for this bot|disabled in (?:settings|connectors))\b/i;
const APPROVAL_WAIT =
  /\b(approval card|waiting for (?:your |user )?approval|needs your approval|approve or decline|confirm on the card|tap confirm|nothing is sent until|not executed yet)\b/i;
const EMPTY_RESULT =
  /^\s*(\[\s*\]|\{\s*\}|no results?|nothing found|no matches|not found|empty)\b/i;

/**
 * Semantic classification of one tool result: did something actually
 * happen, or did the tool merely return a polite failure? JSON failures
 * ({saved:false}, {executed:false,denied:true}, error fields), approval
 * cards / connect cards (a handoff, not an execution), blocked pages,
 * disabled-tool strings and empty searches are NON-evidence even when
 * the loop marked the call status "ok".
 */
export function classifyToolResult(
  name: string,
  status: string,
  result?: unknown,
): { evidence: boolean; category: EvidenceCategory; reason?: string } {
  const category = toolEvidenceCategory(name);
  if (NON_EVIDENCE_TOOLS.has(name)) return { evidence: false, category, reason: "plumbing" };
  if (status !== "ok") return { evidence: false, category, reason: "error" };
  const text = typeof result === "string" ? result : result == null ? "" : JSON.stringify(result);
  if (!text.trim()) return { evidence: false, category, reason: "empty" };

  // Structured result: inspect the JSON payload itself.
  let parsed: unknown = null;
  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try { parsed = JSON.parse(trimmed); } catch { parsed = null; }
  }
  // A saved-file tool only proves a Library file when its result carries
  // the openable ceyo.file payload with an id (Dec 28: sandbox-only files
  // were claimed as saved to Library and were absent there).
  if (["save_file", "export_file", "generate_pdf"].includes(name)) {
    const obj = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : null;
    if (!obj || obj.type !== "ceyo.file" || typeof obj.id !== "string" || !obj.id) {
      return { evidence: false, category, reason: "no_library_file" };
    }
  }
  if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) return { evidence: false, category, reason: "empty" };
    } else {
      if (obj.denied === true) return { evidence: false, category, reason: "denied" };
      for (const flag of FALSE_FLAGS) {
        if (obj[flag] === false) return { evidence: false, category, reason: `${flag}:false` };
      }
      const err = obj.error;
      if (typeof err === "string" && err.trim()) return { evidence: false, category, reason: "error_field" };
      if (err && typeof err === "object") return { evidence: false, category, reason: "error_field" };
      // Approval / connect / question cards are handoffs awaiting the
      // user — the action has NOT happened yet.
      const widget = typeof obj.widget === "string" ? obj.widget : "";
      if (widget === "integration_approval" || widget === "connect_app" || widget === "question" || widget === "wallet_approval" || widget === "secure_login") {
        return { evidence: false, category, reason: "approval_card" };
      }
      // Empty search payloads prove nothing was found, let alone done.
      for (const key of ["results", "items", "data", "people", "matches"]) {
        if (Array.isArray(obj[key]) && (obj[key] as unknown[]).length === 0 && category === "search") {
          return { evidence: false, category, reason: "empty_search" };
        }
      }
      if (obj.empty === true && category === "search") return { evidence: false, category, reason: "empty_search" };
    }
  } else if (text.length < 2000) {
    // Unstructured result: catch the same failures in plain strings.
    // (Length-guarded: a long article quoting an error is still content.)
    if (/"(?:saved|executed|sent|published|booked|success|ok|delegated)"\s*:\s*false/.test(text)
      || /"denied"\s*:\s*true/.test(text)
      || /"error"\s*:\s*"(?!")[^"]+"/.test(text)) {
      return { evidence: false, category, reason: "json_failure" };
    }
    if (EMPTY_RESULT.test(text) && category === "search") return { evidence: false, category, reason: "empty_search" };
  }
  if ((name === "browser" || name === "read_url" || name === "http_request") && BLOCKED_PAGE.test(text.slice(0, 1500))) {
    return { evidence: false, category, reason: "blocked_page" };
  }
  if (text.length < 1200 && DISABLED_TOOL.test(text)) return { evidence: false, category, reason: "disabled_tool" };
  if (text.length < 1200 && APPROVAL_WAIT.test(text)) return { evidence: false, category, reason: "approval_card" };
  return { evidence: true, category };
}

/** One ledger record with its semantic evidence verdict attached. */
export function toolRecordFromResult(name: string, status: string, result?: unknown): ToolRecord {
  const verdict = classifyToolResult(name, status, result);
  return {
    name,
    status: status === "ok" ? "ok" : "error",
    evidence: verdict.evidence,
    category: verdict.category,
  };
}

/** Build the ledger from loop transcript events (agent.tool_result parts). */
export function toolLedgerFromEvents(events: readonly Record<string, unknown>[]): ToolRecord[] {
  const out: ToolRecord[] = [];
  for (const event of events || []) {
    if (event?.type !== "agent.tool_result") continue;
    const part = event.part as Record<string, unknown> | undefined;
    if (!part || typeof part.tool_name !== "string") continue;
    out.push(toolRecordFromResult(part.tool_name, String(part.status ?? ""), part.result));
  }
  return out;
}

/** True when this record actually proves work happened. */
export function isEvidenceRecord(record: ToolRecord): boolean {
  if (NON_EVIDENCE_TOOLS.has(record.name)) return false;
  if (record.evidence !== undefined) return record.evidence && record.status === "ok";
  return record.status === "ok";
}

const recordCategory = (record: ToolRecord): EvidenceCategory =>
  record.category ?? toolEvidenceCategory(record.name);

/** Human label for a tool, for the done/not-done report. No raw tool names for everyday users. */
const TOOL_LABELS: Record<string, { ar: string; en: string }> = {
  web_search: { ar: "البحث", en: "the search" },
  news_search: { ar: "بحث الأخبار", en: "the news search" },
  read_url: { ar: "قراءة الصفحة", en: "reading the page" },
  browser: { ar: "تصفح الموقع", en: "browsing the site" },
  run_code: { ar: "تشغيل الشغل على الكمبيوتر", en: "running it on the computer" },
  file_editor: { ar: "كتابة الملفات", en: "writing the files" },
  export_file: { ar: "تجهيز الملف", en: "preparing the file" },
  save_file: { ar: "حفظ الملف", en: "saving the file" },
  generate_pdf: { ar: "عمل ملف PDF", en: "making the PDF" },
  generate_image: { ar: "رسم الصورة", en: "drawing the image" },
  publish_website: { ar: "نشر الصفحة", en: "publishing the page" },
  request_integration_action: { ar: "تنفيذ الإجراء في التطبيق المرتبط", en: "the action in the connected app" },
  http_request: { ar: "طلب الخدمة الخارجية", en: "the external service request" },
  send_thing: { ar: "الإرسال", en: "sending" },
  start_background_task: { ar: "حفظ المهمة في الخلفية", en: "saving the background task" },
  show_card: { ar: "تجهيز البطاقة", en: "preparing the card" },
  calculate: { ar: "الحساب", en: "the calculation" },
  remember: { ar: "حفظ المعلومة", en: "saving that" },
  create_routine: { ar: "جدولة التكرار", en: "scheduling it" },
  call_user: { ar: "جدولة المكالمة", en: "scheduling the call" },
};
export function toolLabel(name: string, lang: TaskLang): string {
  return TOOL_LABELS[name]?.[lang] ?? (lang === "ar" ? "جزء من الشغل" : "part of the work");
}

export type ClaimCategory = "send" | "publish" | "book" | "file" | "code_run" | "routine" | "generic";

/**
 * Completion claims by category (Arabic + English). A send/book/publish/
 * file claim needs evidence of that kind of effect — a web search or a
 * calculation never proves a message was sent or a room was booked.
 */
const CLAIM_PATTERNS: { category: ClaimCategory; re: RegExp }[] = [
  { category: "send", re: /(تم الإرسال|تم الارسال|أرسلت|ارسلت|بعتها|بعته|بعتّه|بعت الرسالة|بعت الإيميل|بعت الايميل|وصلت الرسالة|message (?:was )?sent|email (?:was )?sent|i sent|sent it|sent the (?:message|email)|it'?s sent)/i },
  { category: "publish", re: /(تم النشر|نشرتها|نشرته|الموقع (?:بقى )?(?:لايف|شغال|منشور)|الصفحة (?:بقت )?(?:لايف|منشورة)|site is live|website is live|it'?s live|now live|published|deployed)/i },
  { category: "book", re: /(تم الحجز|حجزت|تم الشراء|اشتريت|طلبته|طلبتها|تم الطلب|booked|booking (?:is )?confirmed|reservation (?:is )?confirmed|ordered it|purchased)/i },
  { category: "file", re: /(الملف جاهز|جهزت الملف|عملت الملف|حفظت الملف|تم حفظ الملف|تم إنشاء الملف|تم انشاء الملف|أنشأت ملف|انشأت ملف|قمت بإنشاء ملف|قمت بانشاء ملف|إنشاء ملف تقرير|file is ready|saved the file|created the file|pdf is ready|saved (?:it )?(?:to|in) (?:the )?library|in your library|حفظته في المكتبة|حفظتها في المكتبة|موجود في المكتبة|في مكتبتك)/i },
  // Live Dec 15: "الناتج من التشغيل هو 1060" and "تم إنشاء تذكير وروتين"
  // shipped with NO tool event — neither phrasing matched the old patterns.
  { category: "code_run", re: /(الناتج من التشغيل|ناتج التشغيل|شغّلت الكود|شغلت الكود|نفّذت الكود|نفذت الكود|تم تشغيل الكود|الكود اشتغل|output of running|i ran the code|ran the code|code (?:ran|executed)|execution (?:output|result) is)/i },
  { category: "routine", re: /(تم إنشاء (?:تذكير|روتين)|تم انشاء (?:تذكير|روتين)|أنشأت (?:تذكير|روتين)|انشأت (?:تذكير|روتين)|عملت(?:لك)? (?:تذكير|روتين)|جدولت(?:ه|ها|لك)?|سجلت التذكير|التذكير (?:اتعمل|اتسجل|جاهز)|الروتين (?:اتعمل|اتسجل|جاهز)|هفكّرك|هفكرك كل|reminder (?:is )?(?:set|created)|routine (?:is )?(?:set|created|saved)|i(?:'ll| will) remind you)/i },
  { category: "generic", re: /(خلصت|خلصتها|خلصته|عملتها|عملته|أنجزت|انجزت|تم بنجاح|تم التنفيذ|سجلت|جهزت لك|جهزتها|الموقع جاهز|الصفحة جاهزة|كل حاجة جاهزة|النتيجة جاهزة|بقى جاهز|بقت جاهزة|جاهز دلوقتي|جاهزة دلوقتي|تمام جاهز|لقد قمت بـ|قمت بالبحث|بحثت في الإنترنت|بحثت في الانترنت|وجدت بعض الأخبار|all done|done!|completed|finished|successfully|all set|it'?s ready|ready now)/i },
];
/** Bare "جاهز/ready" counts only as a standalone verdict, not "جاهز أساعدك". */
const BARE_READY = /(?:^|[.!؟?\n،,]\s*)(?:جاهز|جاهزة|ready)(?:\s*[.!✅]|$)/i;
const NEGATED_BEFORE = /(مش|ما|لم|لن|لسه ما|لسه|not|never|haven'?t|hasn'?t|didn'?t|won'?t|isn'?t|aren'?t|no longer)\s*(?:\S+\s+){0,3}$/i;

/**
 * Claim categories present in the text, ignoring negated claims
 * ("ما بعتش", "مش هقولك إنها خلصت", "not done yet" are honesty, not claims).
 */
export function detectCompletionClaims(text: string): ClaimCategory[] {
  const t = text || "";
  const found = new Set<ClaimCategory>();
  for (const { category, re } of CLAIM_PATTERNS) {
    const global = new RegExp(re.source, "gi");
    let m: RegExpExecArray | null;
    while ((m = global.exec(t)) !== null) {
      const before = t.slice(Math.max(0, m.index - 40), m.index);
      if (NEGATED_BEFORE.test(before)) continue;
      // "جاهز؟" / "ready?" is a question, not a verdict.
      if (/^\s*[؟?]/.test(t.slice(m.index + m[0].length))) continue;
      found.add(category);
      break;
    }
  }
  if (BARE_READY.test(t) && !/(جاهز|ready)\s*[؟?]/.test(t)) found.add("generic");
  return [...found];
}

const INCOMPLETE_ADMISSION =
  /(لسه|لم يتم|ما خلص|مخلصش|ما تمش|فشل|مقدرتش|ما قدرتش|ناقص|متبقي|من غير نتائج|بدون نتائج|انتهت المهلة|not done|not finished|failed|couldn'?t|incomplete|still (?:need|missing|left)|remaining|without (?:search )?results|timed out)/i;

/** The honest replacement text when a claim has no evidence behind it. */
export function noEvidenceGateText(lang: TaskLang): string {
  return lang === "ar"
    ? "استنى، أنا لسه ما نفذتش حاجة فعليًا، فمش هقولك إنها خلصت. لو قصدك حاجة تانية وضحلي."
    : "Hold on — I haven’t actually done anything yet, so I won’t tell you it’s finished. Clarify if you meant something else.";
}

/** True when the text IS the gate's no-evidence replacement (loop already gated). */
export function isGateReplacedText(text: string): boolean {
  const t = (text || "").trim();
  return t.startsWith("استنى، أنا لسه ما نفذتش") || t.startsWith("Hold on — I haven’t actually done");
}

export interface CompletionGateResult {
  /** False = the claim must not be delivered as-is (no evidence). */
  allowed: boolean;
  /** Final text to deliver (honest note appended when needed). */
  text: string;
  done: string[];
  notDone: string[];
  /** Claim categories that lacked matching evidence (when blocked). */
  missing?: ClaimCategory[];
  reason?: "no_evidence" | "all_failed" | "partial_failure" | "missing_category_evidence";
}

/**
 * The programmatic gate before "خلصت": the claim is checked against the
 * tool ledger, semantically. A claim category (send/publish/book/file)
 * needs evidence of that kind of effect — search/calculate results never
 * satisfy it, and a tool whose result is a JSON failure / approval card /
 * blocked page is not evidence at all. Admitting incompleteness elsewhere
 * in the text does NOT rescue an unsupported claim ("بعتها بس لسه...").
 * Partial failure hidden behind an "all done" -> an honest not-done line
 * from the ledger is appended. Conversation passes untouched.
 */
export function completionGate(input: {
  text: string;
  ledger: readonly ToolRecord[];
  actionAsk: boolean;
  lang: TaskLang;
}): CompletionGateResult {
  const text = input.text || "";
  const evidence = (input.ledger || []).filter((r) => !NON_EVIDENCE_TOOLS.has(r.name));
  const ok = evidence.filter(isEvidenceRecord);
  const failed = evidence.filter((r) => !isEvidenceRecord(r));
  const done = [...new Set(ok.map((r) => toolLabel(r.name, input.lang)))];
  const notDone = [...new Set(failed.map((r) => toolLabel(r.name, input.lang)))];
  const claimCategories = detectCompletionClaims(text);
  const claims = claimCategories.length > 0;
  const admits = INCOMPLETE_ADMISSION.test(text);

  if (claims && (input.actionAsk || evidence.length > 0)) {
    const missing = claimCategories.filter((category) => {
      if (category === "generic") return ok.length === 0;
      // Code-run / routine claims need THAT tool's success by name: a
      // search or any other "action" never proves code ran or a reminder
      // was saved.
      if (category === "code_run") return !ok.some((r) => r.name === "run_code");
      if (category === "routine") return !ok.some((r) => ["create_routine", "update_routine", "set_routine_active", "call_user"].includes(r.name));
      // File/Library claims: only a verified ceyo.file result proves it;
      // generic "action" (run_code, file_editor) never does (Dec 28).
      if (category === "file") return !ok.some((r) => ["save_file", "export_file", "generate_pdf"].includes(r.name) && recordCategory(r) === "file");
      // Live Dec 15 quiz: show_card delivered the card in this chat, then
      // the final "I sent you the quiz" was gate-replaced with "I haven't
      // done anything". An in-chat card/image IS the delivery a send
      // claim refers to here; it still never proves an external send
      // claim category on its own in other contexts — the claim text is
      // about this chat's card/image (the only deliverable produced).
      if (category === "send" && ok.some((r) => ["show_card", "generate_image"].includes(r.name))) return false;
      return !ok.some((r) => {
        const c = recordCategory(r);
        return c === category || c === "action";
      });
    });
    if (missing.length > 0) {
      // A generic "finished" that itself admits the failure ("Finished
      // without search results" after the search timed out) is an honest
      // partial report, not a false completion: deliver it with the
      // ledger's not-done note instead of replacing it with "clarify".
      // Specific claims (send/publish/book/file/…) are never rescued.
      if (missing.length === 1 && missing[0] === "generic" && ok.length === 0 && evidence.length > 0 && admits) {
        const note = input.lang === "ar"
          ? `واللي ما تمش: ${notDone.join("، ")} — قول «كمل» وهحاول فيه تاني بطريقة تانية.`
          : `What didn’t get done: ${notDone.join(", ")} — say “continue” and I’ll try that part another way.`;
        return { allowed: true, text: `${text.trim()}\n\n${note}`, done, notDone, reason: "partial_failure" };
      }
      return {
        allowed: false,
        text: noEvidenceGateText(input.lang),
        done,
        notDone,
        missing,
        reason: ok.length === 0
          ? (evidence.length > 0 ? "all_failed" : "no_evidence")
          : "missing_category_evidence",
      };
    }
  }
  if (claims && !admits && failed.length > 0) {
    const note = input.lang === "ar"
      ? `اللي تم فعلًا: ${done.join("، ") || "جزء من الشغل"}. واللي ما تمش: ${notDone.join("، ")} — قول «كمل» وهحاول فيه تاني بطريقة تانية.`
      : `What actually got done: ${done.join(", ") || "part of the work"}. What didn’t: ${notDone.join(", ")} — say “continue” and I’ll try that part another way.`;
    return { allowed: true, text: `${text.trim()}\n\n${note}`, done, notDone, reason: "partial_failure" };
  }
  return { allowed: true, text, done, notDone };
}

/**
 * Done / not-done report built ONLY from the ledger (budget/deadline
 * endings, partial delivery). Never from model memory.
 */
export function ledgerReport(ledger: readonly ToolRecord[], lang: TaskLang): string {
  const evidence = (ledger || []).filter((r) => !NON_EVIDENCE_TOOLS.has(r.name));
  const done = [...new Set(evidence.filter(isEvidenceRecord).map((r) => toolLabel(r.name, lang)))];
  const notDone = [...new Set(evidence.filter((r) => !isEvidenceRecord(r)).map((r) => toolLabel(r.name, lang)))];
  if (lang === "ar") {
    return [
      done.length ? `اللي تم فعلًا: ${done.join("، ")}.` : "لسه ما فيش حاجة تمت فعليًا.",
      notDone.length ? `واللي ما تمش: ${notDone.join("، ")}.` : "",
    ].filter(Boolean).join(" ");
  }
  return [
    done.length ? `What actually got done: ${done.join(", ")}.` : "Nothing has actually been done yet.",
    notDone.length ? `What didn’t: ${notDone.join(", ")}.` : "",
  ].filter(Boolean).join(" ");
}

/* ------------------------------------------------------------------ */
/* 3b. Execution-to-end gate: a do-it ask needs matching tool evidence */
/* ------------------------------------------------------------------ */

/**
 * The deliverable kind a "do it" request needs before any final answer
 * may stand (Grok-style operator rule): searching/reading/planning or
 * describing the work never counts as executing it. Returns null for
 * pure conversation, questions and text-only deliverables (a draft
 * written in chat, an explanation, an opinion) — those are complete
 * as plain replies and must never be gated.
 */
export type ExecutionCategory =
  | "file" | "send" | "publish" | "book" | "code_run" | "routine" | "media" | "action";

const EXECUTE_VERB =
  /(اعمل|اعملي|جهز|جهّز|أنشئ|انشئ|اصنع|اكتب|اكتبلي|ابنِ|ابني|صمم|صمّم|شغل|شغّل|نفذ|نفّذ|حوّل|حول|ابعت|أرسل|ارسل|هات|جيب|سلّم|سلم|create|make|generate|build|write|design|produce|prepare|fix|edit)/i;

export function requiredExecutionCategory(text: string): ExecutionCategory | null {
  const t = (text || "").trim();
  if (!t) return null;
  if (wantsRoutine(t)) return "routine";
  // Explicit no-file ("من غير ملف" / "no file"): a compute ask answered in
  // chat, never a file deliverable — wins over the file branch below
  // (live Jan 1: the negated ملف made EXECUTE_VERB+ملف classify "file").
  if (isExplicitNoFile(t)) return wantsCodeRun(t) || wantsCalculation(t) ? "code_run" : null;
  // A file deliverable wins over code_run: "ملف جواه الكود … ونفذ
  // بالكمبيوتر" is a file ask (needs a verified Library file), not a
  // sandbox code run — sandbox output alone delivered no file live
  // Jan 1 while the English twin, saved to the Library, succeeded.
  if (isFileRequest(t)) return "file";
  if (wantsCodeRun(t)) return "code_run";
  const apply = EXECUTE_VERB.test(t);
  if (apply && /(ملف|تقرير|مستند|جدول بيانات|عرض تقديمي|شرائح|\bpdf\b|excel|spreadsheet|presentation|powerpoint|\bcsv\b|document|report|\bfile\b)/i.test(t)) return "file";
  if (apply && /(فيديو|فيلم|أنيميشن|انيميشن|ريلز|صورة|صور|رسمة|تعليق صوتي|\bvideo\b|animation|motion graphic|\breel\b|\bimage\b|picture|illustration|voiceover)/i.test(t)) return "media";
  if (/\b(publish|deploy|launch|host|go live)\b/i.test(t) || /(انشر|نشر|ارفع الموقع|ارفع الصفحة|خليه لايف|خلي الموقع لايف|اعمله لايف)/.test(t)) return "publish";
  if (/\b(book|reserve|order|buy|purchase|checkout)\b/i.test(t) || /(احجز|اطلب|اشتري|اشترِ|اعمل طلب|حجز)/.test(t)) return "book";
  if (/\b(send|post|message|tweet)\b/i.test(t)
    || /\be-?mail\b[^.!?\n]{0,30}\b(send|to|for)\b/i.test(t)
    || /(ابعت|أرسل|ارسل|رسّل|ابعتها|ابعتله|ارسلها)/.test(t)) return "send";
  if (/\b(call|phone|ring)\b[^.!?\n]{0,20}\b(me|him|her|them)\b/i.test(t) || /(كلمني|اتصل بيا|اتصل عليا)/.test(t)) return "send";
  if (apply && /(موقع|تطبيق|بوت|مشروع|صفحة|متجر|نظام|لعبة|website|web ?site|\bapp\b|\bbot\b|project|\bpage\b|\bstore\b|\bsystem\b|\bgame\b|code|كود|برنامج|script)/i.test(t)) return "action";
  if (/(صلّح|صلح|عدّل|عدل)[^.!?\n]{0,40}(الكود|المشروع|الموقع|التطبيق|الصفحة|الملف|code|project|site|app|file)/i.test(t)) return "action";
  return null;
}

/** Tool names that could produce evidence for each execution category. */
export function executionEvidenceTools(category: ExecutionCategory): string[] {
  switch (category) {
    case "file": return ["save_file", "generate_pdf", "export_file", "create_document"];
    case "media": return ["generate_image", "create_full_video", "create_video_montage", "create_motion_video", "render_html_video", "make_promo_video", "create_voiceover", "export_file", "save_file"];
    case "send": return ["request_integration_action", "browser", "send_thing", "message_person", "dispatch_webhook", "call_user", "phone_call"];
    case "publish": return ["publish_website", "host_telegram_bot", "browser", "run_code", "request_integration_action"];
    case "book": return ["browser", "request_integration_action", "run_code"];
    // calculate counts: exact-math asks are executed for real by the
    // calculate tool (server-direct before the first model step), which
    // is genuine execution, not narration.
    case "code_run": return ["run_code", "calculate"];
    case "routine": return ["create_routine", "update_routine", "set_routine_active", "call_user"];
    case "action": return ["run_code", "file_editor", "git", "browser", "request_integration_action", "http_request", "desktop_command", "publish_website", "export_file", "save_file", "generate_pdf"];
  }
}

/**
 * Does the ledger already prove this execution category happened?
 * Search/read/plan/plumbing records never count; a sandbox-only write
 * (run_code/file_editor) proves code/action work but never a delivered
 * Library file (same rule as the completion gate's file category).
 */
export function hasExecutionEvidence(category: ExecutionCategory, ledger: readonly ToolRecord[]): boolean {
  const ok = (ledger || []).filter((r) => !NON_EVIDENCE_TOOLS.has(r.name) && isEvidenceRecord(r));
  switch (category) {
    case "file":
      return ok.some((r) => ["save_file", "export_file", "generate_pdf"].includes(r.name) && recordCategory(r) === "file");
    case "media":
      return ok.some((r) => recordCategory(r) === "file"
        || /video|image|audio|voiceover|motion|montage|promo|render/i.test(r.name)
        || ["export_file", "save_file"].includes(r.name));
    case "code_run":
      return ok.some((r) => r.name === "run_code" || r.name === "calculate");
    case "routine":
      return ok.some((r) => ["create_routine", "update_routine", "set_routine_active", "call_user"].includes(r.name));
    case "action":
      return ok.some((r) => ["action", "file", "publish", "send", "book", "calculate"].includes(recordCategory(r))
        || ["file_editor", "git"].includes(r.name));
    case "send":
    case "publish":
    case "book":
      return ok.some((r) => {
        const c = recordCategory(r);
        return c === category || c === "action";
      });
  }
}

/** True when the text itself plainly admits the work is not finished. */
export function textAdmitsIncomplete(text: string): boolean {
  return INCOMPLETE_ADMISSION.test(text || "");
}

/** Honest standalone final when an execution ask never got evidence. */
export function executionNotDoneText(lang: TaskLang): string {
  return lang === "ar"
    ? "لسه ما نفذتش ده فعليًا لحد دلوقتي، فمش هقول إنه خلص. قولي «كمل» وهكمل التنفيذ على طول من نفس النقطة."
    : "I haven't actually executed this yet, so I won't say it's done. Say 'continue' and I'll carry on executing from exactly this point.";
}

/**
 * End-of-run file-delivery check: the final text claims a file is ready
 * but neither a verified Library file (ledger) nor the end-of-run sweep
 * actually attached one. Returns the honest note to append, or null when
 * delivery is proven. (Live Jan 1: an English file ask was answered
 * "file ready" in text with no card and nothing in the Library.)
 */
export function fileDeliveryGapNote(input: {
  text: string;
  ledger: readonly ToolRecord[];
  attached: number;
  lang: TaskLang;
}): string | null {
  if (input.attached > 0) return null;
  if (hasExecutionEvidence("file", input.ledger)) return null;
  if (!detectCompletionClaims(input.text || "").includes("file")) return null;
  return input.lang === "ar"
    ? "ملحوظة: الملف ما اترفقش في الرد ده فعليًا، فاعتبره لسه ما تسلّمش. قولي «كمل» وهسلّمه على طول."
    : "Note: the file wasn't actually attached to this reply, so it hasn't been delivered yet. Say “continue” and I'll deliver it right away.";
}

/* ------------------------------------------------------------------ */
/* 4. Voice task-update packets (interface for the voice phase)        */
/* ------------------------------------------------------------------ */

/**
 * LiveKit data topic carrying bot task updates during a call. The voice
 * worker publishes these; the client speaks/shows the short text and the
 * same text lands in the chat (call follow-up), so a spoken update is
 * never lost. Wiring the worker to live jobs needs owner/bot/conversation
 * identity in the dispatch metadata (voice phase) — the packet contract
 * and the client handling are ready now.
 */
export const TASK_UPDATE_TOPIC = "ceyo-task-updates";

export interface VoiceTaskUpdate {
  type: "ceyo.task_update";
  taskId: string;
  kind: TaskUpdateKind;
  text: string;
  /** True = say it briefly out loud; false = chat only. */
  speak: boolean;
}

export function buildVoiceTaskUpdate(taskId: string, kind: TaskUpdateKind, lang: TaskLang, detail = ""): VoiceTaskUpdate {
  return {
    type: "ceyo.task_update",
    taskId,
    kind,
    text: botTaskUpdateText(kind, lang, detail),
    // Only important moments interrupt a call; milestones stay in chat.
    speak: kind === "waiting" || kind === "failed" || kind === "completed" || kind === "cancelled",
  };
}

export function parseVoiceTaskUpdate(raw: unknown): VoiceTaskUpdate | null {
  let value: unknown = raw;
  if (typeof raw === "string") {
    try { value = JSON.parse(raw); } catch { return null; }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.type !== "ceyo.task_update") return null;
  if (typeof v.taskId !== "string" || typeof v.text !== "string" || !v.text.trim()) return null;
  const kinds: TaskUpdateKind[] = ["started", "milestone", "queued", "waiting", "completed", "completed_partial", "failed", "cancelled", "resumed"];
  if (!kinds.includes(v.kind as TaskUpdateKind)) return null;
  return {
    type: "ceyo.task_update",
    taskId: v.taskId,
    kind: v.kind as TaskUpdateKind,
    text: v.text.slice(0, 600),
    speak: v.speak === true,
  };
}
