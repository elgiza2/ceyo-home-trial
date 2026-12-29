import { isUsageExhausted } from "./usage";

/**
 * One classifier for a failed chat reply, so the user never gets the old
 * generic "حصلت مشكلة عندي ومقدرتش أكمل الرد ده" for a failure we can
 * actually name — and never gets a false "say continue" for a failure
 * that continuing cannot fix (daily limit, dead provider credit, a
 * conversation too long for the model).
 */
export type ChatReplyFailureKind =
  | "timeout"
  | "daily_limit"
  | "provider_quota"
  | "overloaded"
  | "connection"
  | "context_too_long"
  | "empty_answer"
  | "task_too_big"
  | "refusal"
  | "usage_check"
  | "unknown";

export function classifyChatReplyFailure(detail: string, timedOut = false): ChatReplyFailureKind {
  const d = detail || "";
  if (timedOut || /hit the time limit|task timed out/i.test(d)) return "timeout";
  // The user's own daily allowance is not a provider outage: saying
  // "continue" here looped users into the same wall.
  if (isUsageExhausted(d) || /used today's usage|daily limit|limit renews/i.test(d)) return "daily_limit";
  if (/could not check usage|usage check|usage_unavailable/i.test(d)) return "usage_check";
  if (/quota|insufficient|provider 402|AI is not configured|no provider|all providers down/i.test(d)) return "provider_quota";
  if (/overloaded|provider 429|\b429\b|rate.?limit|provider 5\d\d/i.test(d)) return "overloaded";
  if (/connection dropped|fetch failed|network|terminated|ECONN|socket|timed out|timeout/i.test(d)) return "connection";
  if (/provider (400|413|422)|context.*(too long|length)|too many tokens|maximum context/i.test(d)) return "context_too_long";
  if (/no answer was completed|did not complete an answer|empty provider response|empty answer/i.test(d)) return "empty_answer";
  if (/bigger than one reply|could not finish it this time|step budget|exhausted.*steps/i.test(d)) return "task_too_big";
  if (/couldn't complete that request|rephrase/i.test(d)) return "refusal";
  return "unknown";
}

const NOTES: Record<ChatReplyFailureKind, { ar: string; en: string; resumable: boolean }> = {
  timeout: {
    ar: "المهمة خدت وقت طويل أوي ووقفت قبل ما تخلص.",
    en: "The task hit the time limit (about 45 minutes) before finishing.",
    resumable: true,
  },
  daily_limit: {
    ar: "وصلت لحد الاستخدام اليومي، والحد بيتجدد بكره. تقدر ترقي خطتك من الإعدادات لو عايز تكمل النهاردة.",
    en: "You've used today's usage. Your limit renews tomorrow — you can upgrade in Settings to keep going today.",
    resumable: false,
  },
  provider_quota: {
    ar: "رصيد مزود الذكاء الاصطناعي خلص أو المفاتيح مش متاحة دلوقتي، جرّب تاني بعد شوية.",
    en: "The AI provider credit ran out or its keys are unavailable right now. Please try again in a little while.",
    resumable: false,
  },
  overloaded: {
    ar: "الخدمة مضغوطة دلوقتي، استنى دقيقة وابعت تاني.",
    en: "I'm a bit overloaded right now. Wait a minute and send it again.",
    resumable: true,
  },
  connection: {
    ar: "الاتصال وقع لحظة، ابعت تاني وهكمل من حيث وقفت.",
    en: "The connection dropped for a moment. Send it again and I'll pick up where I left off.",
    resumable: true,
  },
  context_too_long: {
    ar: "المحادثة دي بقت طويلة أوي على النموذج، ابدأ محادثة جديدة وهكمل معاك هناك.",
    en: "This conversation got too long for the model. Start a new chat and I'll continue there.",
    resumable: false,
  },
  empty_answer: {
    ar: "النموذج مردش المرة دي، ابعت تاني وهرد عليك.",
    en: "The model didn't answer this time. Send it again and I'll reply.",
    resumable: true,
  },
  task_too_big: {
    ar: "المهمة دي أكبر من رد واحد ومخلصتش المرة دي، ومفيش حاجة اتسجلت إنها خلصت.",
    en: "This task is bigger than one reply and I could not finish it this time. Nothing was recorded as done.",
    resumable: true,
  },
  refusal: {
    ar: "مقدرتش أكمل الطلب ده بصياغته دي، جرّب تصيغه بطريقة تانية.",
    en: "I couldn't complete that request as written. Please rephrase it.",
    resumable: false,
  },
  usage_check: {
    ar: "مقدرتش أتحقق من حد الاستخدام دلوقتي، جرّب تاني بعد لحظة.",
    en: "Could not check usage just now. Please try again in a moment.",
    resumable: true,
  },
  unknown: {
    ar: "الرد وقف قبل ما يخلص، دوس إعادة المحاولة أو ابعت تاني.",
    en: "The reply stopped before finishing. Tap retry or send it again.",
    resumable: true,
  },
};

export function chatReplyFailureNote(detail: string, opts: { arabic: boolean; timedOut?: boolean }) {
  const kind = classifyChatReplyFailure(detail, opts.timedOut);
  const entry = NOTES[kind];
  const base = opts.arabic ? entry.ar : entry.en;
  // "Say continue" only when continuing can actually resume the work.
  const note = entry.resumable
    ? `${base} ${opts.arabic ? "تقدمك محفوظ — قول «كمل» وهكمل من حيث وقفت." : "Progress is saved — say \"continue\" and I'll pick up where I stopped."}`
    : base;
  return { kind, note, resumable: entry.resumable };
}

/**
 * One silent auto-retry before the user ever sees a failure — only for
 * transient kinds and only when nothing visible or effectful happened
 * yet (no tool call, no tool result, no streamed answer), so a retry
 * can never duplicate an external action or retract shown text.
 */
const AUTO_RETRY_KINDS = new Set<ChatReplyFailureKind>(["overloaded", "connection", "empty_answer", "usage_check"]);

export function shouldAutoRetryChatReply(
  detail: string,
  events: readonly { type: string; parts?: readonly { type?: string; text?: string }[] }[],
  aborted: boolean,
): boolean {
  if (aborted) return false;
  if (!AUTO_RETRY_KINDS.has(classifyChatReplyFailure(detail))) return false;
  return !events.some((e) => e.type === "agent.tool_use" || e.type === "agent.tool_result"
    || (e.type === "agent.message" && (e.parts ?? []).some((part) => part.type === "text" && !!part.text?.trim())));
}
