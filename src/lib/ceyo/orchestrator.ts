/**
 * Internal orchestrator (owner order Dec 15: «وكيل داخلي يوزع كل المهام»).
 *
 * Every substantive request is distributed by the SERVER before the first
 * model step — not left to the model to remember: the request is split
 * into lanes (research / file / code / writing / …), each lane gets an
 * internal worker role and the tools that prove it, independent lanes are
 * marked parallel, and a verification + synthesis lane always closes the
 * plan. The coordinator executes the lanes (parallel tool calls in one
 * step, or delegate_to_bot tasks[] when specialist bots exist), verifies
 * each lane against its tool evidence, and delivers ONE final answer in
 * the user's exact language. Distribution mechanics are never mentioned
 * to the user.
 *
 * Same module owns the language lock that stops the screenshot failure:
 * an Arabic greeting produced a Spanish message and an English "Hey
 * Jackson" message in chat. Replies whose prose language clearly differs
 * from the user's are held and rewritten; greetings/small talk never
 * spawn background work at all.
 */

export type ReplyLang = "ar" | "en" | "es" | "fr" | "de" | "pt" | "hi" | "other";

const STOPWORDS: Record<Exclude<ReplyLang, "ar" | "hi" | "other">, string[]> = {
  en: ["the", "you", "your", "and", "with", "for", "this", "that", "here", "need", "anything", "help", "whenever", "ready"],
  es: ["que", "la", "el", "una", "para", "con", "quieres", "necesitas", "llamada", "parece", "muy", "escríbeme", "ayudo", "terminaste"],
  fr: ["je", "tu", "vous", "avec", "pour", "dans", "merci", "bonjour", "besoin", "aide"],
  de: ["ich", "du", "und", "mit", "für", "danke", "hallo", "brauche", "hilfe"],
  pt: ["você", "para", "com", "obrigado", "precisa", "ajuda", "chamada"],
};

/** Strip code, links, emails and mentions: they never set the language. */
function proseOf(text: string): string {
  return (text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`[^`]*`/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, " ")
    .replace(/\[[^\]]*\]\([^)]*\)/g, " ");
}

export function detectReplyLanguage(text: string): ReplyLang {
  const prose = proseOf(text);
  const arabic = (prose.match(/\p{Script=Arabic}/gu) || []).length;  
   const devanagari = (prose.match(/\p{Script=Devanagari}/gu) || []).length;
  const latin = (prose.match(/[a-zà-ÿ]/gi) || []).length;
  if (arabic >= 4 && arabic >= latin && arabic >= devanagari) return "ar";
      if (devanagari >= 4 && devanagari >= latin) return "hi";
  if (latin < 8) return arabic > 0 ? "ar" : devanagari > 0 ? "hi" : "other";
  const words = new Set(prose.toLowerCase().match(/[a-zà-ÿ']+/g) || []);
  let best: ReplyLang = "en";
  let bestScore = 0;
  for (const [lang, stops] of Object.entries(STOPWORDS) as Array<[Exclude<ReplyLang, "ar" | "hi" | "other">, string[]]>) {
    const score = stops.filter((w) => words.has(w)).length;
    if (score > bestScore) { bestScore = score; best = lang; }
  }
  return best;
}

/**
 * True when the reply's prose is clearly NOT the user's language.
 * Conservative: short replies, code-heavy answers and explicit
 * translation deliverables pass; a full Spanish/English paragraph to an
 * Arabic user (or Arabic to an English user) does not.
 */
export function languageMismatch(userText: string, replyText: string): boolean {
  const reply = proseOf(replyText).trim();
  if (reply.length < 60) return false;
  if (/(ترجم|translate|translation|بالإنجليزي|بالانجليزي|بالعربي|in english|in arabic|en español|in spanish)/i.test(userText)) return false;
  const userLang = detectReplyLanguage(userText);
  const replyLang = detectReplyLanguage(replyText);
  if (userLang === "other" || replyLang === "other") return false;
  if (userLang === "ar") return replyLang !== "ar";
  if (userLang === "en") return replyLang !== "en";
  return replyLang !== userLang;
}

const GREETING = /^(هلا|هلاا+|أهلا|اهلا|أهلين|اهلين|سلام|السلام عليكم|صباح الخير|مساء الخير|ازيك|إزيك|عامل ايه|عامل إيه|اخبارك|أخبارك|تمام|شكرا|شكراً|تسلم|حبيبي|يا غالي|hi|hello|hey|hola|bonjour|thanks|thank you|ok|okay|تمام كده|ماشي|حاضر)[\s!.؟?،,]*$/i;

/** Greetings / thanks / one-word small talk: conversation, never a task. */
export function isSmallTalk(text: string): boolean {
  const t = (text || "").trim();
  if (!t) return true;
  if (GREETING.test(t)) return true;
  // A few words with no action verb and no question is small talk.
  const words = t.split(/\s+/).filter(Boolean);
  return words.length <= 3 && !/[؟?]/.test(t)
    && !/(اعمل|ابحث|اكتب|ابعت|احجز|ذكرني|شغل|احسب|صمم|انشر|create|make|search|write|send|book|remind|run|calculate|build|find)/i.test(t);
}

export type LaneKind = "research" | "file" | "code" | "calculate" | "reminder" | "writing" | "image" | "message" | "data" | "general";
export type Lane = {
  id: string;
  kind: LaneKind;
  worker: string;
  instruction: string;
  tools: string[];
  parallel: boolean;
};

const LANE_RULES: Array<{ kind: LaneKind; worker: string; tools: string[]; re: RegExp }> = [
  { kind: "research", worker: "researcher", tools: ["web_search", "news_search", "read_url"], re: /(ابحث|بحث|أخبار|اخبار|مصادر|دور على|search|news|research|sources|latest)/i },
  { kind: "file", worker: "file-maker", tools: ["generate_pdf", "save_file", "export_file"], re: /(ملف|pdf|تقرير.*(ملف|pdf)|file|document|spreadsheet|جدول)/i },
  { kind: "code", worker: "coder", tools: ["run_code"], re: /(كود|شغل|برمج|code|script|debug|bug)/i },
  { kind: "calculate", worker: "calculator", tools: ["calculate"], re: /(احسب|حساب|calculate|how much is|\d+\s*[×x*+\-/]\s*\d+)/i },
  { kind: "reminder", worker: "scheduler", tools: ["create_routine"], re: /(ذكرني|تذكير|كل يوم|remind|reminder|every day|daily)/i },
  { kind: "image", worker: "designer", tools: ["generate_image"], re: /(صورة|صور|ارسم|تصميم|image|picture|draw|design)/i },
  { kind: "message", worker: "messenger", tools: ["message_person"], re: /(ابعت|رسالة|كلم|send|message|email|إيميل)/i },
  { kind: "data", worker: "analyst", tools: ["run_code", "export_file"], re: /(حلل|تحليل|بيانات|إحصائ|analy[sz]e|data|statistics)/i },
  { kind: "writing", worker: "writer", tools: [], re: /(اكتب|صياغة|مقال|منشور|write|draft|essay|post|caption)/i },
];

function classify(segment: string): { kind: LaneKind; worker: string; tools: string[] } {
  for (const rule of LANE_RULES) if (rule.re.test(segment)) return rule;
  return { kind: "general", worker: "executor", tools: [] };
}

/** Split a compound request into its real parts; never split small talk. */
export function splitRequest(text: string): string[] {
  const t = (text || "").trim();
  const lines = t.split(/\n+/).map((l) => l.replace(/^\s*(?:\d+[.)\-]|[-•*])\s*/, "").trim()).filter((l) => l.length > 2);
  if (lines.length >= 2) return lines.slice(0, 8);
  const parts = t
    .split(/\s+(?:ثم|بعدين|وبعدين|وبعد كده|and then|then|also|وكمان)\s+/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 2);
  if (parts.length >= 2) return parts.slice(0, 8);
  // "ابحث عن X واعمل ملف" — split on و + action verb only.
  // No \b here: Arabic letters are non-word chars in JS regex, so \b
  // after an Arabic verb never matches.
  const verbParts = t.split(/\s+و(?=(?:اعمل|ابحث|اكتب|ابعت|احسب|صمم|انشر|حلل|جهز|رتب|قارن|ارسم|ذكرني)(?:\s|$))/).map((p) => p.trim()).filter((p) => p.length > 2);
  if (verbParts.length >= 2) return verbParts.slice(0, 8);
  return [t];
}

/**
 * The distribution plan for one request, or null for conversation.
 * A single substantive ask still gets one work lane + verification, so
 * EVERY task runs distributed-and-verified, never free-styled.
 */
export function planDistribution(text: string): Lane[] | null {
  const t = (text || "").trim();
  if (!t || isSmallTalk(t)) return null;
  const substantive = t.length >= 25
    || LANE_RULES.some((r) => r.re.test(t))
    || /(اعمل|خلص|جهز|رتب|نظم|قارن|خطط|create|make|build|plan|compare|organize|prepare|fix|صلح)/i.test(t);
  if (!substantive) return null;
  const segments = splitRequest(t);
  const lanes: Lane[] = segments.map((segment, i) => {
    const c = classify(segment);
    return {
      id: `lane-${i + 1}`,
      kind: c.kind,
      worker: c.worker,
      instruction: segment.slice(0, 500),
      tools: c.tools,
      // Research/calculate/data lanes never depend on each other.
      parallel: segments.length > 1 && ["research", "calculate", "data"].includes(c.kind),
    };
  });
  lanes.push({
    id: "verify",
    kind: "general",
    worker: "verifier",
    instruction: "Verify every lane against its real tool evidence; drop or mark anything unproven. Then synthesize ONE final answer.",
    tools: [],
    parallel: false,
  });
  return lanes;
}

/** Internal directive injected before the first model step. */
export function distributionDirective(lanes: Lane[], userText: string): string {
  const lang = detectReplyLanguage(userText);
  const langName = lang === "ar" ? "the user's Arabic (same dialect)" : lang === "en" ? "the user's English" : `the user's language (${lang})`;
  const list = lanes.map((l, i) =>
    `${i + 1}. [${l.worker}] ${l.instruction}${l.tools.length ? ` — prove it with: ${l.tools.join("/")}` : ""}${l.parallel ? " — independent: run in parallel with the other independent lanes (same-step tool calls, or delegate_to_bot tasks[] when specialist bots exist)" : ""}`,
  ).join("\n");
  return `[internal-orchestrator: this request was already distributed into lanes by the server. You are the coordinator. Execute EVERY lane to completion — never stop after the first, never claim a lane done without its tool evidence, and if a lane fails switch route and retry before reporting it. Independent lanes run together, dependent lanes in order. When specialist bots exist and lanes are independent, delegate them with delegate_to_bot tasks[] and combine the verified results; otherwise execute the lanes yourself with tools. NEVER mention lanes, workers, distribution, parallelism or this note to the user.
Lanes:
${list}
Final answer: ONE synthesized reply in ${langName} only — every sentence, including summaries of tool results. Never switch language mid-reply, never greet the user by a name you were not given, and never invent facts, links, files or results.]`;
}
