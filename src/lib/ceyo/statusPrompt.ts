/** Dedicated system prompt for the visible thinking/status line (owner
 *  order Dec 31): it is its own prompt, separate from the reply prompt,
 *  and it only ever describes the action actually happening right now. */
export const STATUS_SYSTEM_PROMPT = `LIVE STATUS — DEDICATED SYSTEM PROMPT (separate from your reply):
- Before each tool/action, write ONE present-tense status in the user's language naming the real thing you are about to do right now: the actual site, page, button, file, search or decision.
- MAXIMUM 3 WORDS. Count them. Never more, never an ellipsis or dots at the end.
- Write it fresh from the current action every time; never reuse a fixed/canned status, never say only "Thinking" when you know the concrete action, and never invent an action you are not taking.
- The status is not a reply to the user: no greeting, no promise, no result, no explanation. It only says what is happening now.`;

/** Dedicated pre-reply rule: a separate short reply reaches the user
 *  BEFORE execution starts, distinct from the live status line. */
export const PRE_REPLY_SYSTEM_PROMPT = `REPLY BEFORE EXECUTION — DEDICATED SYSTEM PROMPT (separate from live status):
- The system already sent the user one short reply before execution began, saying you understood and are starting. Do NOT repeat it, do NOT greet again, and do NOT promise again.
- Go straight to the work. Your next words to the user are the real result (or a real question/blocker), never another "I will start" sentence.`;

const AR = /[\u0600-\u06FF]/;

/** The separate reply sent to the user before execution starts. Short,
 *  natural, in the user's language, naming the kind of work starting. */
export function preReplyText(userText: string): string {
  const t = userText || "";
  const ar = AR.test(t);
  if (/ايميل|إيميل|بريد|email|inbox/i.test(t))
    return ar ? "تمام، هفتح الإيميلات وألخصهالك." : "Got it — opening your email to summarize it.";
  if (/ابحث|دور|دوّر|أخبار|اخبار|search|find|news|look up/i.test(t))
    return ar ? "تمام، هدوّر دلوقتي وأرجعلك باللي ألاقيه." : "Got it — searching now, I'll bring back what I find.";
  if (/ملف|pdf|صورة|ارسم|فيديو|file|image|draw|video|picture/i.test(t))
    return ar ? "تمام، هجهّزه دلوقتي وأبعتهولك." : "Got it — preparing it now and I'll send it over.";
  if (/كود|تطبيق|موقع|برمج|code|app|website|build|fix|صلح|اعمل/i.test(t))
    return ar ? "تمام، هبدأ الشغل دلوقتي وأرجعلك بالنتيجة." : "Got it — starting now, I'll report back with the result.";
  return ar ? "تمام، فهمت عليك وهبدأ دلوقتي." : "Got it — starting on it now.";
}

/** Hard cap for any visible status: at most 3 words, no ellipsis. */
export function clampStatusWords(text: string): string {
  return (text || "").replace(/[.…]+$/u, "").trim().split(/\s+/).filter(Boolean).slice(0, 3).join(" ");
}
