/** @doc Long-task support for the agent loop: tool-failure reflection and context compaction. */
type Msg = { role: string; content?: string | null; tool_calls?: any[]; tool_call_id?: string; name?: string };

export const MAX_SAME_FAILURES = 3;

/** Tracks repeated failures of the same tool+input so the agent changes approach instead of looping. */
export function createFailureTracker() {
  const counts = new Map<string, number>();
  const keyOf = (name: string, args: unknown) => `${name}:${JSON.stringify(args ?? {}).slice(0, 500)}`;
  return {
    /** Non-mutating look-ahead: has this exact call already failed enough
     *  times that repeating it verbatim must be refused before it runs? */
    peek(name: string, args: unknown): { attempt: number; giveUp: boolean } {
      const attempt = counts.get(keyOf(name, args)) ?? 0;
      return { attempt, giveUp: attempt >= MAX_SAME_FAILURES };
    },
    record(name: string, args: unknown, ok: boolean): { attempt: number; note: string | null; giveUp: boolean } {
      const key = keyOf(name, args);
      if (ok) { counts.delete(key); return { attempt: 0, note: null, giveUp: false }; }
      const attempt = (counts.get(key) ?? 0) + 1;
      counts.set(key, attempt);
      if (attempt >= MAX_SAME_FAILURES) return { attempt, giveUp: true, note: `This exact action failed ${attempt} times. Do not repeat it. Use a different method, or tell the user honestly what blocked you.` };
      return { attempt, giveUp: false, note: `Self-check (attempt ${attempt}/${MAX_SAME_FAILURES}): read the error, find the cause, then change the code, selector or approach before retrying. If on a website, use look to see the page first.` };
    },
  };
}

/** Real serialized size: tool_call arguments and array parts (data-URL photos)
 *  count too. Counting them as ~0 let a 641k-char request pass a 40k budget
 *  and every provider rejected the same conversation forever (Dec 12). */
export function messageSize(m: Msg): number {
  try { return JSON.stringify(m).length; } catch { return typeof m.content === "string" ? m.content.length : 2000; }
}
export const messagesSize = (messages: Msg[]) => messages.reduce((n, m) => n + messageSize(m), 0);

/** Drop tool messages whose call is gone and assistant tool_calls with no
 *  result after them — providers 400 on orphan tool shapes. */
export function dropOrphanTools(messages: Msg[]): Msg[] {
  const callIds = new Set<string>();
  for (const m of messages) if (m.role === "assistant") for (const c of m.tool_calls ?? []) if (c?.id) callIds.add(c.id);
  const answered = new Set(messages.filter((m) => m.role === "tool" && m.tool_call_id).map((m) => m.tool_call_id as string));
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "tool" && (!m.tool_call_id || !callIds.has(m.tool_call_id))) messages.splice(i, 1);
    else if (m.role === "assistant" && m.tool_calls?.length && !m.tool_calls.some((c) => answered.has(c?.id))) {
      const { tool_calls: _drop, ...rest } = m;
      messages[i] = { ...rest, content: typeof m.content === "string" && m.content ? m.content : "[earlier tool step omitted]" };
    }
  }
  return messages;
}

const DATA_URL = /data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{200,}/gi;
export const stripDataBlobs = (text: string) => text.replace(DATA_URL, "[embedded file omitted]");

/** Shrinks the HISTORY to a HARD budget, keeping the latest turns intact.
 *  System messages are EXCLUDED from the budget and never shortened or
 *  dropped (Phase 1): the pinned prompt alone is ~27k chars, so counting
 *  it against a 40k budget crushed real history to almost nothing. The
 *  last 6 user turns are protected from dropping/shortening (huge tool
 *  results inside them may still shrink). */
export const HISTORY_BUDGET_CHARS = 60_000;
export const PROTECTED_TURNS = 6;
/** Separate safety ceiling for system text alone (prompt + memories +
 * skills). Not part of the history budget; only a bloated system (e.g.
 * 30 custom skills) is ever trimmed, from the tail. */
export const SYSTEM_MAX_CHARS = 48_000;
export function compactMessages(messages: Msg[], budget = HISTORY_BUDGET_CHARS, keepRecent = 5): Msg[] {
  if (messages.some((m) => m.tool_calls?.length)) dropOrphanTools(messages);
  // Cached per-message sizes: re-stringifying the whole transcript on every
  // shorten/drop iteration made compaction quadratic — a ~120-turn history
  // with browser DOM dumps took >8s of blocked event loop per agent step.
  let sizes = messages.map(messageSize);
  const historyTotal = () => messages.reduce((n, m, i) => n + (m.role === "system" ? 0 : sizes[i] ?? 0), 0);
  let total = historyTotal();
  const size = () => total;
  const resync = () => { sizes = messages.map(messageSize); total = historyTotal(); };
  // Protected window: from the PROTECTED_TURNS-th last user message onward.
  const protectedFrom = () => {
    let seen = 0, lastUser = messages.length;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role !== "user") continue;
      if (seen === 0) lastUser = i;
      if (++seen === PROTECTED_TURNS) return i;
    }
    // Fewer turns than the protected window: only the last user message
    // itself is protected, older tool/assistant bulk can still drop.
    return lastUser;
  };
  const latestImageIdx = () => messages.map((m, i) => Array.isArray(m.content) && (m.content as any[]).some((x: any) => typeof x?.image_url?.url === 'string' && x.image_url.url.startsWith('data:')) ? i : -1).filter((i) => i >= 0).pop() ?? -1;
let kept = 0;
// Embedded data URLs (photos/files) are never useful as base64 text and
  // can be 500k chars in one message: strip them everywhere, including
  // the last user message (its words stay verbatim).
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (typeof m.content === "string" && m.content.includes("base64,")) messages[i] = { ...m, content: stripDataBlobs(m.content) };
    else if (Array.isArray(m.content)) {
      messages[i] = { ...m, content: (m.content as any[]).map((part) => {
        const url = part?.image_url?.url;
        if (typeof url === "string" && url.startsWith("data:") && url.length > 4000) { if (i === latestImageIdx() && kept < 4 && url.length <= 2_500_000) { kept++; return part; } return { type: "text", text: "[photo omitted to fit context]" }; } return typeof url === "string" && url.length < 0
          ? { type: "text", text: "[photo omitted to fit context]" } : part;
      }) as never };
    }
  }
  resync();
  // System safety ceiling (separate from the history budget).
  let systemTotal = messages.reduce((n, m, i) => n + (m.role === "system" ? sizes[i] ?? 0 : 0), 0);
  if (systemTotal > SYSTEM_MAX_CHARS) {
    for (let i = messages.length - 1; i >= 0 && systemTotal > SYSTEM_MAX_CHARS; i--) {
      const m = messages[i];
      if (m.role !== "system" || typeof m.content !== "string") continue;
      const excess = systemTotal - SYSTEM_MAX_CHARS;
      const keep = Math.max(2_000, m.content.length - excess);
      if (m.content.length <= keep) continue;
      messages[i] = { ...m, content: `${m.content.slice(0, keep - 500)}\n…[saved context shortened to fit]…\n${m.content.slice(-400)}` };
      const next = messageSize(messages[i]);
      systemTotal += next - (sizes[i] ?? 0);
      sizes[i] = next;
    }
  }
  if (size() <= budget) return messages;
  const shortenText = (c: string, head: number, tail: number) =>
    c.length > head + tail + 60 ? `${c.slice(0, head)}\n…[output shortened to fit context; rerun if needed]…\n${c.slice(-tail)}` : c;
  const shorten = (i: number, head: number, tail: number) => {
    const m = messages[i];
    if (m.role === "system") return;
    if (typeof m.content === "string") messages[i] = { ...m, content: shortenText(stripDataBlobs(m.content), head, tail) };
    else if (Array.isArray(m.content)) {
      // Photo parts: keep small https images, drop huge data URLs to a note.
      const parts = (m.content as any[]).map((p) => {
        const url = p?.image_url?.url;
        if (typeof url === "string" && url.length > 4000 && i !== latestImageIdx()) return { type: "text", text: "[photo omitted to fit context]" };
        if (typeof p?.text === "string") return { ...p, text: shortenText(p.text, head, tail) };
        return p;
      });
      messages[i] = { ...m, content: parts as never };
    }
    const cur = messages[i];
    if (cur.tool_calls?.length) messages[i] = { ...cur, tool_calls: cur.tool_calls.map((c: any) => c?.function?.arguments?.length > head + tail + 60 ? { ...c, function: { ...c.function, arguments: shortenText(c.function.arguments, head, tail) } } : c) };
    const next = messageSize(messages[i]);
    total += next - (sizes[i] ?? 0);
    sizes[i] = next;
  };
  const toolIdx = () => messages.map((m, i) => (m.role === "tool" ? i : -1)).filter((i) => i >= 0);
  // Old tool results shrink first; the phases below re-check the budget
  // before touching recent results, user words or dropping anything.
  for (const i of toolIdx().slice(0, Math.max(0, toolIdx().length - keepRecent))) shorten(i, 400, 150);
  // Browser tasks: the RECENT tool results are the huge ones (full DOM dumps).
  for (const [head, tail] of [[3000, 1000], [800, 300], [200, 80]] as const)
    for (const i of toolIdx().slice(-keepRecent)) { if (size() <= budget) break; shorten(i, head, tail); }
  const lastUserIdx = () => messages.map((m, i) => (m.role === "user" ? i : -1)).filter((i) => i >= 0).pop() ?? -1;
  // Long assistant/user turns, then system (memories/skills can bloat it).
  for (const [head, tail] of [[600, 200], [200, 60]] as const)
    for (let i = 0; i < messages.length && size() > budget; i++) {
      if (messages[i].role === "system" || i === lastUserIdx()) continue;
      if (i >= protectedFrom() && messages[i].role === "user") continue; // recent user words stay verbatim
      shorten(i, head, tail);
    }
  // Still over: drop oldest history (pair-safe), keep system + last user.
  // Batch the drop (enough oldest messages to cover the excess, then one
  // orphan cleanup) instead of splice+rescan per message.
  while (size() > budget) {
    const keepUser = lastUserIdx();
    let excess = size() - budget;
    const dropIdx = new Set<number>();
    const protect = protectedFrom();
    for (let i = 0; i < messages.length && excess > 0; i++) {
      if (messages[i].role === "system" || i === keepUser || i >= protect || i === latestImageIdx()) continue;
      dropIdx.add(i);
      excess -= sizes[i] ?? 0;
    }
    if (!dropIdx.size) break;
    for (let i = messages.length - 1; i >= 0; i--) if (dropIdx.has(i)) messages.splice(i, 1);
    dropOrphanTools(messages);
    resync();
  }
  // Last resort: shrink protected tool/assistant text; system and the last
  // user message are never truncated here (fresh-context retry covers a
  // truly poisoned transcript).
  for (let i = 0; i < messages.length && size() > budget; i++) {
    if (messages[i].role === "system" || i === lastUserIdx() || messages[i].role === "user") continue;
    shorten(i, 1000, 200);
  }
  // Still over (poisoned transcript): drop oldest assistant/tool messages
  // even inside the protected window — user words and system stay.
  while (size() > budget) {
    const idx = messages.findIndex((m) => m.role === "assistant" || m.role === "tool");
    if (idx < 0) break;
    messages.splice(idx, 1);
    dropOrphanTools(messages);
    resync();
  }
  // Poisoned-history emergency only: older user turns shrink, then drop,
  // keeping at least the last two user messages and the last one verbatim.
  // Normal histories never reach here (checkpoint summary handles them).
  for (let i = 0; i < messages.length && size() > budget; i++) {
    if (messages[i].role === "user" && i !== lastUserIdx()) shorten(i, 1000, 200);
  }
  while (size() > budget && messages.filter((m) => m.role === "user").length > 2) {
    const idx = messages.findIndex((m, i) => m.role === "user" && i !== latestImageIdx());
    if (idx < 0 || idx === lastUserIdx()) break;
    messages.splice(idx, 1);
    dropOrphanTools(messages);
    resync();
  }
  return messages;
}

/** Cap one tool result before it enters the model transcript (browser DOM dumps). */
export function capToolResultForModel(result: string, max = 12_000): string {
  if (result.length <= max) return result;
  const head = Math.floor(max * 0.75);
  return `${result.slice(0, head)}\n…[tool output truncated: ${result.length} chars total; narrow the query or read a specific part if you need more]…\n${result.slice(-(max - head))}`;
}

export const PLANNING_RULES = `Think, act, observe and verify internally until the goal is delivered. Speak naturally like a friend: one short sentence before substantial external work, then separate updates only for real discoveries or a change of approach. Never narrate tools, execution steps/counts or internal provider/fetching costs unless explicitly asked. Ordinary conversation, lookups and short requests need no plan or task card. For genuinely large multi-part work, call update_plan FIRST with 3-5 short deliverables (real deliverable names, not tools), then work through it, marking finished steps [x] by calling update_plan again. Use the most suitable available tool; do not force simple work into start_long_task. When an action fails, inspect the cause and switch to a genuinely different route (browser fails -> read_url/web_search/http_request; read_url fails -> browser or another source; a connected app fails -> the service's own site in the browser or connect_app; code fails -> a different approach, not the same code again; an Apify Actor fails -> another Actor or find_tools) — try at least 2 distinct routes before reporting any blocker, and never replay a write with an unknown outcome or repeat an exact call that already failed repeatedly. Never end a turn on a promise ("I'll start/link/deploy/report back", "هبدأ… وأبلغك بالنتيجة"): execute with tools in the same turn and verify the result, or state the one real blocker plainly. Verify before claiming completion. Ask the user ONLY when the answer would change the outcome: a different recipient, amount, date, a public or irreversible result, a cost, or a needed sign-in/approval. Everything else: pick a sensible default, mention it in one short line, and keep going. When you truly must ask, batch every open question into ONE ask_user call. Explain real user purchases and necessary payments honestly. Final answer: the result itself, short and friendly, with descriptively named links/files and unfinished parts stated plainly.`;

/** Big multi-part work starts with a short plan, before any other tool. */
export const BIG_TASK_PLAN_DIRECTIVE = "This is big multi-part work: before any other tool (asking the user or an approval card excepted), call update_plan with 3-5 short deliverables — the real things you will hand over, not tool names or execution steps. Then start on the first one and mark each [x] as it finishes.";

/** Injected with mid-run steering so the plan tracks the user's new words. */
export const STEER_PLAN_NOTE = "[The user just sent new instructions while you were working — they steer this same task, they are not a new task. Fold them into what you are doing now, drop anything they replaced, and if there is a current plan or this is big multi-part work, call update_plan now with the revised 3-5 deliverables before continuing.]";

/**
 * Ask-gate: a question is worth interrupting the user for only when the
 * answer changes the outcome. Technical asks (IDs/code/API details the
 * agent can find itself) and a second ask in the same run are rejected
 * once, so the model checks its context / picks a default first; if it
 * still asks after that, the card goes through (see agentLoop).
 */
/** Asking permission to continue work the user already ordered ("shall I
 *  proceed?") stops a long task for nothing — the order IS the permission. */
export function looksLikeContinuationAsk(question: string): boolean {
  const t = (question || "").trim();
  if (!t || t.length > 220) return false;
  return /\b(?:shall|should|can|may|do you want me to|would you like me to)\s+(?:i\s+)?(?:continue|proceed|go ahead|keep going|carry on|start|begin)\b/i.test(t)
    || /\b(?:continue|proceed|go ahead)\s*\?/i.test(t)
    || /(?:أكمل|اكمل|أبدأ|ابدا|أواصل|اواصل|أستمر|استمر)\s*(?:الشغل|العمل|المهمة|كده|دلوقتي)?\s*[؟?]/.test(t)
    || /(?:تحب|عايزني|هل تريد(?:ني)? أن)\s+(?:أكمل|اكمل|أبدأ|أستمر|اواصل)/.test(t);
}

/** Plan steps the model has not marked [x] yet — the loop's own record
 *  that work remains, whatever the draft final claims. */
export function unfinishedPlanSteps(plan: readonly string[]): string[] {
  return (plan || []).map((s) => String(s).trim()).filter((s) => s && !/^\[x\]/i.test(s) && !/\[x\]\s*$/i.test(s) && !/^~~/.test(s));
}

const PLAN_TOKEN_STOP = new Set([
  "continue", "resume", "carry", "task", "file", "files", "text", "create", "make", "build", "write", "download", "ready", "deliver", "finish", "complete", "computer", "browser", "page", "title", "open", "send", "user", "assistant", "please", "using", "then", "first", "next", "step", "steps", "plan", "report", "tell", "result", "results", "exact", "org", "com", "www", "txt", "html", "png", "mp4", "py",
  "كمل", "كمّل", "المهمة", "المهمه", "الشغل", "ملف", "اعمل", "إنشاء", "انشاء", "ابعت", "أرسل", "ارسل", "جاهز", "للتنزيل", "كمبيوتر", "بالكمبيوتر", "دلوقتي", "الآن", "اولا", "أولا",
]);
function salientPlanTokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const raw of String(text || "").toLowerCase().match(/[a-z0-9]+(?:[._-][a-z0-9]+)+|[a-z0-9]{4,}|[\u0600-\u06FF]{4,}/g) ?? []) {
    if (!PLAN_TOKEN_STOP.has(raw)) out.add(raw);
    for (const part of raw.split(/[._-]+/)) if (part.length >= 4 && !PLAN_TOKEN_STOP.has(part)) out.add(part);
  }
  return out;
}
/** Does a stored conversation plan belong to the latest substantive task?
 *  A bare "continue" reloads the saved plan, but the saved plan can belong
 *  to an older unfinished task while the immediately preceding exchange is
 *  about a different one (live Jan 1: "continue" for a named text file
 *  resumed a stale browser-title plan and answered the old task). Salient
 *  tokens (artifact names, hosts, distinctive nouns) must overlap the
 *  latest user ask or the last assistant message; generic-step plans with
 *  no salient tokens keep the old behavior. */
export function planMatchesLatestTask(plan: readonly string[], texts: readonly string[]): boolean {
  const open = unfinishedPlanSteps(plan);
  if (!open.length) return false;
  const planTokens = salientPlanTokens(open.join("\n"));
  if (!planTokens.size) return true;
  const taskTokens = new Set<string>();
  for (const t of texts) for (const tok of salientPlanTokens(t)) taskTokens.add(tok);
  return [...planTokens].some((tok) => taskTokens.has(tok));
}

/** A no-tool-call reply that only promises the next step ("Now I'll search…",
 *  "دلوقتي هبحث…") is a progress note, not a final answer: accepting it ends
 *  the task mid-way with nothing done after it. */
export function looksLikeContinuationPromise(text: string): boolean {
  const t = (text || "").trim();
  if (!t) return false; // long promise replies escaped the old 1600 cap
  const tail = t.slice(-600);
  // NOTE: no \b around Arabic — JS \b is ASCII-only, so "هبدأ " never
  // matched and a promise-only final ("هبدأ في الخطوات دي دلوقتي وأبلغك
  // بالنتيجة فور انتهائها", live Dec 19, twice) ended the task with
  // nothing executed.
  return /\b(?:now|next|then|first),?\s+i(?:'ll| will| am going to|'m going to)\s+(?:search|look|check|open|read|run|create|build|write|make|generate|send|fetch|compare|analy[sz]e|start|continue|proceed|gather|collect|prepare|finish|complete|link|connect|deploy|publish|upload|set up)\b/i.test(tail)
    || /\bi(?:'ll| will)\s+(?:now\s+)?(?:search|look into|check|open|read|run|create|build|write|make|generate|send|fetch|compare|analy[sz]e|gather|collect|prepare|finish|complete|link|connect|deploy|publish|upload|start|begin|report back|let you know)\b[^.!?]*[.!…]?\s*$/i.test(tail)
    || /\b(?:i(?:'ll| will)\s+)?(?:report back|let you know)\b[^.!?]*(?:when|once|as soon as)\b/i.test(tail)
    || /(?:دلوقتي|الآن|بعد كده|بعدين|أولاً|اولا|فورًا|فورا)\s+(?:ه|سأ|سوف\s+أ)(?:بحث|دور|شوف|فتح|قرأ|قرا|شغل|عمل|كتب|جهز|حضر|بدأ|بدا|كمل|راجع|قارن|حلل|جمع|ربط|نشر|رفع|نفذ|صلح|عدل|بعت|رسل)/.test(tail)
    || /(?:هبدأ|هبدا|سأبدأ|سوف أبدأ|أبدأ الآن|هكمل|سأكمل|هبحث|سأبحث|هدور|هشوف|هعمل|سأعمل|هجهز|سأجهز|هراجع|هربط|سأربط|أربط|هنشر|سأنشر|هنفذ|سأنفذ|هرفع|سأرفع|هشغل|سأشغل|هصلح|هعدل|هبعت|سأرسل)/.test(tail)
    || /(?:أبلغك|هبلغك|سأبلغك|أوافيك|هوافيك|سأوافيك|أقولك|هقولك)[^.!؟?]*(?:النتيجة|فور|لما|أول ما|عند الانتهاء|انتهائها|تخلص|يخلص)/.test(tail);
}

/** Long / explicitly multi-step work: server-direct shortcuts (one search
 *  with the whole prompt as its query, "answer only from these sources")
 *  sabotage it — the model must plan and run each step itself. */
export function isMultiStepTask(text: string): boolean {
  const t = (text || "").trim();
  if (!t) return false;
  const numbered = (t.match(/(?:^|\n)\s*(?:\d{1,2}[).]|[-•*])\s+\S/g) || []).length;
  if (numbered >= 3) return true;
  if (/\bstep\s*1\b[\s\S]*\bstep\s*2\b/i.test(t) || /(?:الخطوة|خطوة)\s*1[\s\S]*(?:الخطوة|خطوة)\s*2/.test(t)) return true;
  return t.length > 280;
}

export function askGateRejection(question: string, asksAlreadyShown: number, gateAlreadyUsed: boolean): string | null {
  if (gateAlreadyUsed) return null;
  if (looksLikeTechnicalAsk(question)) {
    return "Not asked: that is a technical detail you can find yourself. Check what you already have first (earlier messages, saved memories, read_telegram_messages, list_connected_accounts, list_my_bots, read_vault) and use your tools. Only ask again if it truly needs the user's own sign-in, approval, or a choice that changes the recipient, amount, date, public/irreversible outcome or cost — and batch every open question into that one ask_user.";
  }
  if (asksAlreadyShown >= 1) {
    return "Not asked yet: you already asked once in this run. First check the conversation, saved context and tool results, and pick a sensible default for anything that does not change the recipient, amount, date, public/irreversible outcome or cost (mention the default in one line and continue). Only ask again if the answer truly changes the outcome or needs sign-in/approval — and batch every remaining question into that one ask_user.";
  }
  return null;
}

/** Coarse route a tool belongs to, for the distinct-routes ledger: two
 *  browser failures are one route tried, browser + read_url is two. */
export function toolRoute(name: string): string {
  if (name === "browser") return "browser";
  if (name === "read_url") return "read";
  if (name === "web_search" || name === "news_search" || name === "search_documents") return "search";
  if (name === "http_request" || name === "dispatch_webhook") return "http";
  if (/^apify_/.test(name)) return "apify";
  if (/integration|connected_accounts|connect_app/.test(name)) return "integration";
  if (/^(run_code|file_editor|git|grep_code|code_outline|computer)/.test(name)) return "code";
  return name;
}

/** Tools that are not a route to the goal (asking, planning, discovery). */
const NON_ROUTE_TOOLS = new Set(["ask_user", "update_plan", "find_tools", "find_skills", "load_skill"]);
export const isRouteTool = (name: string) => !NON_ROUTE_TOOLS.has(name);

/**
 * On a tool failure, the mapped alternative route — injected into the
 * tool result so the next step switches method instead of retrying the
 * same way or giving up. Never overrides unknown-effect write safety:
 * a write whose outcome is unknown still must not repeat.
 */
export function alternativeRouteDirective(name: string): string {
  const route = toolRoute(name);
  const map: Record<string, string> = {
    browser: "Alternative route: do not just reopen the same page. Read it without the browser (read_url), search for the same information (web_search/news_search), call the site's public API (http_request), or use an Apify Actor for that platform (apify_search).",
    read: "Alternative route: open the page in the browser tool instead, or web_search for the same information from a different source and read that. Do not retry the same URL the same way.",
    search: "Alternative route: reword the search once, then read_url a known page directly, use the browser tool, http_request a public API, or apify_search for a platform Actor. Do not repeat the same query.",
    http: "Alternative route: read_url or open the page in the browser tool, or find the same data via web_search / a connected app. Do not repeat the identical request.",
    integration: "Alternative route: do it on the service's own website with the browser tool, or connect_app if the account is not connected yet, or find_tools for another capability. Keep doing every part that does not need that app.",
    code: "Alternative route: read the actual error, then take a different approach — smaller step, different library/language/tool (file_editor, grep_code, code_outline to inspect first). Do not rerun the same code unchanged.",
    apify: "Alternative route: apify_search for a different Actor for the same platform/data, or find_tools, or get it via browser/read_url/web_search. Do not rerun the same Actor with the same input.",
  };
  return map[route] ?? "Alternative route: switch method — find_tools for a matching capability, or use a different tool/source for the same goal. Do not repeat the identical call, and do not hand the work back to the user.";
}

/** Final text that gives up / hands the work back after tool failures. */
export function looksLikeGiveUp(text: string): boolean {
  if (looksLikeRefusal(text)) return true;
  const t = text.toLowerCase();
  return /\b(i (?:couldn'?t|could not|wasn'?t able|was not able|failed to|am unable|can'?t|cannot) (?:complete|finish|do|access|open|reach|get|find|retrieve|send|create|make)|unable to (?:complete|finish|proceed)|please (?:try again later|do it (?:yourself|manually)|open (?:it|the site) yourself)|you(?:'ll| will) need to do (?:it|this) (?:yourself|manually)|i(?:'ll| will) have to (?:stop|give up) here|there(?:'s| is) nothing (?:more|else) i can do)\b/.test(t)
    || /(مقدرتش (?:أكمل|اكمل|أخلص|اخلص|أعمل|اعمل|أوصل|اوصل)|مش قادر (?:أكمل|اكمل|أخلص|اخلص)|جرّب بنفسك|جرب بنفسك|اعملها بنفسك|للأسف مش هقدر|مش هعرف أكمل|مش هعرف اكمل)/.test(text);
}

/** The model printed a tool call as text (JSON, XML or harmony syntax) instead of calling it. */
export function looksLikeFakeToolCall(text: string, toolNames: readonly string[] = []): boolean {
  if (/```(json)?\s*\{[\s\S]*"(action|tool|tool_name|function|name)"\s*:/.test(text)) return true;
  // A choice written as raw JSON ({"kind":"choice",...}) instead of the ask_user
  // tool call: the loop nudges the model to call the tool; if it still writes
  // JSON, the transcript renders it as a tappable card instead.
  if (/"kind"\s*:\s*"(choice|question)"/.test(text)) return true;
  if (/<\/?(tool_call|function_call|invoke)\b/i.test(text) || /\bto=functions\.\w+/.test(text)) return true;
  return toolNames.some((n) => n.length > 3 && new RegExp(`\\{\\s*"(name|tool)"\\s*:\\s*"${n}"`).test(text));
}

/** First-answer refusal or "do it yourself" instructions where tools could act instead. */
export function looksLikeRefusal(text: string): boolean {
  const t = text.toLowerCase();
  return /\b(i can(?:'|no)t|i(?:'m| am) (?:unable|not able)|i don'?t have (?:access|the ability)|as an ai|you (?:can|will need to|need to|should) (?:run|install|deploy|open|go to))\b/.test(t)
    || /(لا أستطيع|لا استطيع|لا يمكنني|ما اقدرش|مقدرش|مش هقدر|معنديش صلاحية|ليس لدي (?:القدرة|صلاحية)|لا أملك (?:القدرة|صلاحية)|يمكنك (?:تشغيل|تثبيت|رفع)|عليك (?:تشغيل|تثبيت|رفع))/.test(text);
}

/** Plain greeting / smalltalk / thanks: conversation only. It must never
 *  create a task, load an old plan, or resume waiting work (live Dec 20:
 *  "hello" restarted an old task). Any action verb disqualifies it. */
export function isPlainConversation(text: string): boolean {
  const t=(text||"").trim().toLowerCase().replace(/[.!؟?،,…]+$/u,"").trim();
  if(!t||t.length>60||looksLikeActionRequest(t)) return false;
  return /^(hi|hello|hey|yo|hiya|good (morning|afternoon|evening|night)|thanks|thank you|thx|ok|okay|cool|nice|great|bye|goodbye|see you|how are you|what'?s up|sup)$/.test(t)
    || /^(سلام|السلام عليكم|وعليكم السلام|اهلا|أهلا|اهلاً|أهلاً|هلا|هلا والله|يا هلا|هلا بيك|هلا بيكي|اهلا بيك|أهلا بيك|مرحبا|مرحباً|هاي|صباح الخير|مساء الخير|ازيك|إزيك|عامل ايه|عامل إيه|اخبارك|أخبارك|شكرا|شكراً|تمام|حلو|ممتاز|كويس|مع السلامة|باي|نورت|منور)$/.test(t);
}

/** Explicit resume of earlier work — the ONLY case an old plan/task may
 *  be reloaded. A new request never resurrects old work (Dec 20). */
export function isExplicitContinuation(text: string): boolean {
  const t=(text||"").trim();
  if(!t||t.length>120) return false;
  return /^(كمل|كمّل|كملها|كمله|كمل الشغل|استأنف|تمام كمل|ايوه كمل|أيوه كمل|continue|resume|carry on|go ahead)(\s|$|[.!؟?،,])/i.test(t)
    || /(كمل|كمّل|استأنف|continue|resume)\s+(المهمة|المهمه|الشغل|اللي كنت|القديمة|القديمه|the task|it)\b/i.test(t);
}
export function isExplicitCancel(text: string): boolean {
  const t=(text||"").trim();
  return /(وقف|أوقف|اوقف|الغي|إلغي|كنسل|بطل|stop|cancel)\s+(المهمة|المهمه|الشغل|القديمة|القديمه|the task|it|that)/i.test(t)
    || /^(وقف|الغي|إلغي|كنسل|stop|cancel)(ها|ه|\s|$|[.!؟?،,])/i.test(t);
}

/** The user asked for something to be done (search, open, make, send, book…), not just a chat answer. */
export function looksLikeActionRequest(text: string): boolean {
  const t = text.trim();
  if (t.length < 4) return false;
  const en = /\b(search|look up|find|open|visit|browse|check|scrape|download|create|make|build|write (?:a|an|the|me)|generate|draft|send|post|publish|book|order|schedule|remind|set up|install|deploy|run|execute|calculate|convert|translate (?:this|the)|summari[sz]e (?:this|the)|analy[sz]e|compare|research|monitor|track|edit|fix|export|upload|record|call me|wake me)\b/i;
  const ar = /(ابحث|دور|دوّر|شوف|افتح|ادخل|اعمل|اعملي|اعملّي|اكتب|اكتبلي|ابعت|ارسل|أرسل|انشر|احجز|اطلب|جدول|فكرني|فكّرني|ذكرني|نزل|نزّل|حمل|حمّل|صمم|صمّم|ابني|أنشئ|انشئ|جهز|جهّز|حلل|حلّل|قارن|ترجم|لخص|لخّص|احسب|ظبط|ظبّط|صلح|صلّح|عدل|عدّل|سجل|سجّل|تابع|راقب|هات|جيب|جبلي|نفذ|نفّذ|شغل|شغّل|كلمني|صحيني|صحّيني|ارفع|حوّل)/;
  return en.test(t) || ar.test(t);
}

/**
 * Explicit external-data / file requests must start with a real tool call.
 * Live Dec 15: "ابحث في الإنترنت عن أحدث أخبار…" and "اعمل ملف تقرير…"
 * both came back as invented text (2022 links, a file that never existed)
 * even after the action nudge — the model repeated the claim. Forcing the
 * first tool call makes the evidence real. Returns candidate tool names in
 * preference order; the loop forces the first one actually available.
 */
export function forcedToolCandidates(text: string): string[] {
  const t = text || "";
  const news = /(أخبار|اخبار|آخر الأخبار|احدث الاخبار|أحدث الأخبار|latest news|today'?s news|breaking)/i.test(t);
  const search = /(ابحث|دور على|دوّر على|search (?:the web|online|for)|look up|google|في الإنترنت|في الانترنت|على الإنترنت|على الانترنت|أحدث|احدث|latest|today'?s|النهارده|النهاردة|اليوم)/i.test(t)
    && /(ابحث|دور|search|look up|google|أخبار|اخبار|news|سعر|أسعار|اسعار|price|طقس|weather)/i.test(t);
  if (news) return ["news_search", "web_search"];
  if (search) return ["web_search", "news_search"];
  // A requested file/PDF deliverable wins over run-code: Arabic/English
  // asks like "جواه الكود LIVE-OK … نفذ بالكمبيوتر" mention a code word and
  // a run verb, but the deliverable is a Library file, not sandbox output
  // (live Jan 1: Arabic file ask classified code_run, sandbox-only, no
  // file delivered, while the English twin delivered a real file).
  const pdf = /\bpdf\b|بي دي اف/i.test(t);
  const file = isFileRequest(t);
  if (pdf && file) return ["generate_pdf", "save_file", "run_code"];
  if (file) return ["save_file", "generate_pdf", "run_code"];
  // Explicit run-code / routine / exact-math asks: live Dec 15 the model
  // claimed "الناتج من التشغيل هو 1060", "تم إنشاء تذكير وروتين" and a
  // garbled 654321×789 with NO tool event behind any of them. Server-direct
  // execution below covers the parseable forms; these forced candidates
  // cover the rest (model must call the real tool first).
  if (wantsCodeRun(t) && !extractCodeRunRequest(t)) return ["run_code"];
  if (wantsRoutine(t) && !parseRoutineRequest(t)) return ["create_routine"];
  if (wantsCalculation(t) && !extractCalculations(t).length) return ["calculate", "run_code"];
  return [];
}

/** The user explicitly said NO file ("من غير ملف", "بدون ملف", "no file") —
 *  the word ملف/file appears only to exclude it. Live Jan 1: "احسب …
 *  من غير ملف" was classified file (execute verb + the word ملف), so the
 *  gate demanded a Library file and the bot re-delivered the previous
 *  turn's file instead of answering the numbers in chat. An explicit
 *  no-file ask must win over every file pattern below. */
export function isExplicitNoFile(text: string): boolean {
  const t = text || "";
  return /(من غير|بدون|دون|بلا)\s*(?:ما\s+)?(?:تعمل|تعمله|تعمللي|تبعت|تبعته|أعمل|تجهز|ما تجهز)?\s*ملف/.test(t)
    || /(مش|ما)\s*(?:عايز|عاوز|محتاج|هتعمل|هعمل|هنعمل)\s*ملف/.test(t)
    || /ملف\s*(?:لأ|لا|مش مطلوب|مش لازم)/.test(t)
    || /\bno file\b|\bwithout (?:a |any )?(?:file|creating(?: a file)?|making(?: a file)?)\b|\bdon'?t (?:create|make|send|attach)(?:\s+\w+){0,3}\s+file\b|\bnot a file\b/i.test(t);
}

/** Explicit file/PDF deliverable ask (also when combined with a search ask). */
export function isFileRequest(text: string): boolean {
  const t = text || "";
  if (isExplicitNoFile(t)) return false;
  return /(اعمل|اعملي|أنشئ|انشئ|جهز|جهّز|ابعت|أرسل|ارسل|سلّم|سلم|create|make|generate|save|احفظ)[^.!؟?\n]{0,60}(ملف|file|تقرير|report|مستند|document)/i.test(t)
    || /(اكتب|عايز|محتاج|نزّل|نزل|حمّل|حمل|write|want|need|download)[^.!؟?\n]{0,40}(ملف|file|\bpdf\b)/i.test(t)
    || /(في ملف|كملف|as a file|in a file)/i.test(t)
    || /(ملف|file)\s+(تقرير|نصي|pdf)/i.test(t)
    || /(اعمل|اعملي|أنشئ|انشئ|جهز|جهّز|اكتب|create|make|generate|write)[^.!؟?\n]{0,60}\b[\w-]+\.(txt|pdf|csv|md|docx?|xlsx?)\b/i.test(t);
}
export function wantsPdf(text: string): boolean { return /\bpdf\b|بي دي اف/i.test(text || ""); }

/** A short draft that IS the whole requested file content: the request
 *  names the exact token/line ("جواه الكود LIVE-OK", "containing only the
 *  code …") and the draft is that token, not a promise/stub. Such drafts
 *  must be saved as-is — treating length <80 as a stub made the server
 *  demand a full report and drop the file (live Jan 1 Arabic file ask). */
export function isExactShortFileContent(request: string, draft: string): boolean {
  const d = (draft || "").trim().replace(/^```[a-z]*\s*/i, "").replace(/```$/, "").trim();
  if (!d || d.length > 80) return false;
  if (/(هعمل|هجهز|هجهّز|هبعت|هحفظ|سأعمل|سأنشئ|I'll|I will|preparing|working on)/i.test(d)) return false;
  const req = request || "";
  if (d.length >= 4 && req.includes(d)) return true;
  return /(containing only|only (?:the )?(?:code|text|content|word|line)|جواه|محتواه|فيه بس|يحتوي فقط|الكود بس|النص بس)/i.test(req);
}

/** The filename the user actually asked for ("اسمه LIVE126.txt"), if any. */
export function requestedFileName(text: string): string | null {
  const m = /\b([A-Za-z0-9][\w-]*\.(?:txt|pdf|csv|md|docx?|xlsx?))\b/i.exec(text || "");
  if (!m) return null;
  const name = m[1].replace(/[\\/]+/g, "").trim();
  return name.length >= 3 && name.length <= 120 ? name : null;
}

/** A report draft that is not a complete report yet: too short, no sections,
 *  or it admits it found nothing and pads with unrelated sources (live
 *  Dec 21: a "report" saying no details exist, citing a city project).
 *  Such drafts go back for real research instead of being saved as-is. */
export function looksIncompleteReport(request: string, text: string): boolean {
  if (!/(تقرير|report)/i.test(request || "")) return false;
  const t = (text || "").trim();
  if (/(لا تتوفر (?:الكثير من )?التفاصيل|لا توجد معلومات كافية|معلومات غير كافية|لم أجد معلومات|not enough information|insufficient (?:information|details)|little (?:is )?known about)/i.test(t)) return true;
  const sections = (t.match(/^#{1,4}\s/gm) || []).length + (t.match(/^(?:المصادر|الخلاصة|مقدمة|Sources|Conclusion|Summary)\s*:?\s*$/gm) || []).length;
  return t.length < 1500 || (sections < 2 && t.length < 3000);
}

/**
 * Server-direct search plan: forced tool_choice still let the live model
 * invent news/file claims (Dec 15, after the force-tools publish), because
 * some providers ignore/drop tool_choice. So the server itself runs the
 * search before the first model step and hands the model real sources;
 * the model only summarises evidence it cannot fabricate. Returns the
 * tool + args to execute, or null when no explicit search was asked.
 */
export function serverDirectSearch(text: string): { name: string; args: Record<string, string> } | null {
  // Multi-step work plans and searches step by step itself: one server
  // search with the whole multi-part prompt as its query returns junk and
  // the "answer only from these sources" note stops the remaining steps
  // (live Dec 15 long-task test: the entire 5-step prompt was the query).
  if (isMultiStepTask(text)) return null;
  const candidates = forcedToolCandidates(text);
  const name = candidates.find((n) => n === "news_search" || n === "web_search");
  if (!name) return null;
  const raw = (text || "").trim();
  // Topic = what follows عن / about / for when present, else the whole ask
  // minus the command words; search engines handle the rest.
  const after = raw.split(/\s+(?:عن|حول|about|for)\s+/i).slice(1).join(" ").trim();
  const topic = (after || raw.replace(/^(ابحث|دور|دوّر|search|look up|google)\b[^.!؟?\n]{0,30}?(?=أحدث|احدث|آخر|اخبار|أخبار|latest|today|سعر|أسعار|طقس|weather|\S+\s+\S+)/i, "")).trim() || raw;
  const lang = /[\u0600-\u06FF]/.test(raw) ? "ar" : "en";
  return name === "news_search" ? { name, args: { topic, lang } } : { name, args: { query: topic } };
}

/** Asking an everyday user for technical identifiers, code or API steps the agent could find out itself. */
export function looksLikeTechnicalAsk(text: string): boolean {
  const jargon = /(`?\b(?:chat_id|user_id|channel_id|group_id|message_id|getupdates|webhook|endpoint|api key|json|curl|polling|bot api)\b`?)/i;
  const ask = /\b(please (?:provide|share|send)|provide (?:me|the)|share (?:the|your)|send me (?:the|your)|i need (?:you to|the|your|either)|could you (?:give|share|send|provide)|let me know (?:the|your))\b|(أحتاج|احتاج|محتاج|برجاء|يرجى|من فضلك (?:ابعت|شارك|زود)|ابعتلي|ابعت لي|زودني|شاركني|شارك(?:ني)? ال|لو تقدر تزودني|توفّرت|توفرت)/i;
  return jargon.test(text) && ask.test(text);
}

/** Anti-bot or error pages returned as "successful" reads; tell the agent to switch source instead of retrying. */
export function blockedPageNote(result: string): string | null {
  const head = result.slice(0, 1500);
  if (!/(just a moment\.\.\.|attention required|access denied|you don'?t have permission to access|verify you are (?:a )?human|are you a robot|enable javascript and cookies|captcha|request blocked|403 forbidden|status 403)/i.test(head)) return null;
  return "Note: this site blocked automated access (anti-bot page), so the content is NOT real. Don't retry the same site. Use another source: the search-result snippets you already have, a different shop/site, a price-comparison site, or the site's public API. Good-enough data with named sources beats no answer.";
}

/* ------------------------------------------------------------------ */
/* Server-direct actions (live Dec 15 invented run/routine/math)       */
/* ------------------------------------------------------------------ */

/** Arabic-Indic + Eastern Arabic digits → Latin, thousand separators out. */
export function latinDigits(text: string): string {
  return (text || "")
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

const RUN_VERB = /(شغّل|شغل|نفّذ|نفذ|جرّب الكود|run|execute)/i;
const CODE_NOUN = /(كود|code|script|برنامج|بايثون|python|javascript|جافا ?سكريبت)/i;

/** The user explicitly asked for code to be RUN (not just written/explained). */
export function wantsCodeRun(text: string): boolean {
  const t = text || "";
  if (/```/.test(t) && RUN_VERB.test(t.replace(/```[\s\S]*?```/g, " "))) return true;
  if (RUN_VERB.test(t) && CODE_NOUN.test(t)) return true;
  // "اكتب كود … وشغّله / ونفّذه وقولي الناتج"
  if (/(اكتب|اعمل|write|create)/i.test(t) && CODE_NOUN.test(t) && /(وشغ|ونف|ثم شغ|ثم نف|and run|then run|run it|execute it)/i.test(t)) return true;
  return false;
}

/**
 * A fenced code block the user pasted + an explicit run ask: the server can
 * execute it verbatim before the first model step, so the output the model
 * reports is the real stdout, never an invented number.
 */
export function extractCodeRunRequest(text: string): { code: string; language: string } | null {
  const t = text || "";
  if (!wantsCodeRun(t)) return null;
  const block = /```([a-zA-Z0-9_+-]*)\s*\n([\s\S]*?)```/.exec(t);
  if (!block) return null;
  const code = block[2].trim();
  if (!code || code.length > 50_000) return null;
  const langRaw = (block[1] || "").toLowerCase();
  const language = /^(py|python|python3)$/.test(langRaw) ? "python"
    : /^(js|javascript|node|ts|typescript)$/.test(langRaw) ? "javascript"
    : /^(sh|bash|shell|zsh)$/.test(langRaw) ? "bash"
    : /بايثون|python/i.test(t) ? "python"
    : /javascript|جافا ?سكريبت|node/i.test(t) ? "javascript"
    : "python";
  return { code, language };
}

const CALC_VERB = /(احسب|احسبلي|حساب|calculate|compute|كام يساوي|يساوي كام|ناتج|الجذر|square root|sqrt)/i;

/** The user asked for an exact calculation (verb, sqrt, or a big-number expression). */
export function wantsCalculation(text: string): boolean {
  const t = latinDigits(text || "");
  if (CALC_VERB.test(t) && /\d/.test(t)) return true;
  return extractCalculations(t).length > 0;
}

/**
 * Arithmetic expressions the server can hand to the calculate tool verbatim:
 * "654321×789", "الجذر التربيعي لـ 144", "sqrt(2)", "15% من 200".
 * A bare small expression ("2+2" in passing, a date, a phone number) is NOT
 * hijacked — it needs a calc verb, a sqrt, a power, or a ≥4-digit operand.
 */
export function extractCalculations(text: string): string[] {
  const t = latinDigits(text || "").replace(/(\d),(?=\d{3}\b)/g, "$1");
  const out: string[] = [];
  const push = (expr: string) => {
    const clean = expr.replace(/\s+/g, " ").trim();
    if (clean && !out.includes(clean) && out.length < 6) out.push(clean);
  };
  // Square roots first (Arabic + English + symbol).
  for (const m of t.matchAll(/(?:الجذر التربيعي|جذر)\s*(?:لـ|ل|من)?\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?/g)) push(`sqrt(${m[1]})`);
  for (const m of t.matchAll(/(?:square root of|sqrt|√)\s*\(?\s*(\d+(?:\.\d+)?)\s*\)?/gi)) push(`sqrt(${m[1]})`);
  // Percent-of: "15% من 200" / "15% of 200".
  for (const m of t.matchAll(/(\d+(?:\.\d+)?)\s*%\s*(?:من|of)\s*(\d+(?:\.\d+)?)/gi)) push(`(${m[1]} / 100) * ${m[2]}`);
  const hasVerb = CALC_VERB.test(t);
  // Operator chains. ×/÷/− normalize to */- ; a lone "x" between numbers is ×.
  const chain = /(?<![\d.])(\d+(?:\.\d+)?(?:\s*(?:[+\-*/×÷^%]|\bx\b)\s*-?\d+(?:\.\d+)?)+)(?![\d.])/gi;
  for (const m of t.matchAll(chain)) {
    const raw = m[1].trim();
    if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(raw.replace(/\s/g, ""))) continue; // a date
    const operands: string[] = raw.match(/\d+(?:\.\d+)?/g) ?? [];
    const big = operands.some((o) => o.replace(".", "").length >= 4);
    if (!hasVerb && !big && !raw.includes("^")) continue;
    push(raw.replace(/×/g, "*").replace(/÷/g, "/").replace(/\bx\b/gi, "*"));
  }
  return out;
}

/** Exact integer arithmetic (BigInt) for + - * / % ( ) — no float garbling
 *  of big products. Returns null when the expression is not pure integer
 *  arithmetic or a division is not exact (caller falls back to floats). */
export function evaluateExactInteger(expression: string): string | null {
  const src = (expression || "").replace(/\s+/g, "");
  if (!/^[0-9+\-*/%()]+$/.test(src) || !/\d/.test(src)) return null;
  let pos = 0;
  const peek = () => src[pos];
  function parseExpr(): bigint {
    let v = parseTerm();
    while (peek() === "+" || peek() === "-") { const op = src[pos++]; const r = parseTerm(); v = op === "+" ? v + r : v - r; }
    return v;
  }
  function parseTerm(): bigint {
    let v = parseFactor();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = src[pos++]; const r = parseFactor();
      if (op === "*") v = v * r;
      else {
        if (r === 0n) throw new Error("div0");
        if (op === "/" && v % r !== 0n) throw new Error("inexact");
        v = op === "/" ? v / r : v % r;
      }
    }
    return v;
  }
  function parseFactor(): bigint {
    if (peek() === "-") { pos++; return -parseFactor(); }
    if (peek() === "+") { pos++; return parseFactor(); }
    if (peek() === "(") { pos++; const v = parseExpr(); if (peek() !== ")") throw new Error("paren"); pos++; return v; }
    const start = pos;
    while (pos < src.length && /\d/.test(src[pos])) pos++;
    if (start === pos) throw new Error("num");
    return BigInt(src.slice(start, pos));
  }
  try {
    const v = parseExpr();
    return pos === src.length ? v.toString() : null;
  } catch { return null; }
}

const RECURRING = /(كل يوم|يومي|كل أسبوع|كل اسبوع|أسبوعي|اسبوعي|كل ساعة|كل \d+|every day|daily|every week|weekly|every hour|every \d+)/i;

/** Explicit reminder/routine ask (recurring or not). Imperative only: a
 *  report ABOUT a daily routine must not create one. */
export function wantsRoutine(text: string): boolean {
  const t = latinDigits(text || "");
  if (/(صحّيني|صحيني|wake me)/i.test(t)) return false; // wake-up call, not a routine
  const imperative = /(فكّرني|فكرني|ذكّرني|ذكرني|remind me)/i.test(t)
    || /(اعمل|اعملي|أنشئ|انشئ|جدول|عايز|محتاج|create|set up|schedule|want|need)[^.!؟?\n]{0,30}(روتين|تذكير|routine|reminder)/i.test(t);
  return imperative && (RECURRING.test(t) || /(روتين|routine)/i.test(t));
}

export interface RoutineRequest {
  title: string; goal: string;
  interval_hours?: 24 | 168; interval_minutes?: number;
  time_of_day?: string; day_of_week?: number;
}

const HOUR_WORDS: Record<string, number> = {
  "واحدة": 1, "اتنين": 2, "اثنين": 2, "تلاتة": 3, "ثلاثة": 3, "أربعة": 4, "اربعة": 4,
  "خمسة": 5, "ستة": 6, "سبعة": 7, "تمانية": 8, "ثمانية": 8, "تسعة": 9, "عشرة": 10,
  "حداشر": 11, "اتناشر": 12, "اثنا عشر": 12,
};
const WEEKDAY_WORDS: Array<[RegExp, number]> = [
  [/(الأحد|الاحد|sunday)/i, 0], [/(الاتنين|الاثنين|الإثنين|monday)/i, 1],
  [/(التلات|الثلاثاء|tuesday)/i, 2], [/(الأربع|الاربعاء|الأربعاء|wednesday)/i, 3],
  [/(الخميس|thursday)/i, 4], [/(الجمعة|friday)/i, 5], [/(السبت|saturday)/i, 6],
];

/** Pad/trim a phrase to an exact word count (routine title=4, goal=6). */
function exactWords(phrase: string, count: number, filler: string[]): string {
  const words = phrase.split(/\s+/).filter(Boolean).slice(0, count);
  for (const f of filler) { if (words.length >= count) break; if (!words.includes(f)) words.push(f); }
  while (words.length < count) words.push(filler[words.length % filler.length] || "مهم");
  return words.join(" ");
}

/**
 * Parse a recurring reminder/routine the server can create directly:
 * "فكرني كل يوم الساعة 9 الصبح أشرب ميه", "remind me every Monday at 9am to
 * review sales", "كل 30 دقيقة فكرني أقوم أتحرك". One-off reminders return
 * null (forced create_routine lets the model decide) — never silently turn
 * "بكرة" into a daily routine server-side.
 */
export function parseRoutineRequest(text: string): RoutineRequest | null {
  const raw = latinDigits(text || "");
  if (!wantsRoutine(raw) || !RECURRING.test(raw)) return null;
  const ar = /[\u0600-\u06FF]/.test(raw);
  let interval_hours: 24 | 168 | undefined;
  let interval_minutes: number | undefined;
  const everyN = /كل\s+(\d+)\s*(دقيقة|دقائق|دقايق|minutes?|mins?)/i.exec(raw) || /every\s+(\d+)\s*(minutes?|mins?)/i.exec(raw);
  const everyH = /كل\s+(\d+)\s*(ساعة|ساعات|hours?)/i.exec(raw) || /every\s+(\d+)\s*hours?/i.exec(raw);
  if (everyN) interval_minutes = Math.min(10080, Math.max(5, Number(everyN[1])));
  else if (everyH) interval_minutes = Math.min(10080, Math.max(5, Number(everyH[1]) * 60));
  else if (/(كل ساعة|every hour)/i.test(raw)) interval_minutes = 60;
  else if (/(كل أسبوع|كل اسبوع|أسبوعي|اسبوعي|every week|weekly)/i.test(raw)) interval_hours = 168;
  else interval_hours = 24;
  // Clock time: الساعة 9 / الساعة تسعة الصبح / 9:30 pm / at 9am.
  let time_of_day: string | undefined;
  const clock = /(?:الساعة|الساعه|at)\s+(\d{1,2})(?::(\d{2}))?\s*(الصبح|صباحا|صباحاً|am|بالليل|مساء|مساءً|pm|الظهر|العصر|المغرب)?/i.exec(raw)
    || /(\d{1,2})(?::(\d{2}))\s*(am|pm|الصبح|صباحا|مساء|بالليل)?/i.exec(raw)
    || /(\d{1,2})\s*(am|pm)\b/i.exec(raw);
  const hourWord = /(?:الساعة|الساعه)\s+(واحدة|اتنين|اثنين|تلاتة|ثلاثة|أربعة|اربعة|خمسة|ستة|سبعة|تمانية|ثمانية|تسعة|عشرة|حداشر|اتناشر)\s*(الصبح|صباحا|بالليل|مساء|الظهر|العصر|المغرب)?/.exec(raw);
  const applyMeridiem = (h: number, marker?: string) => {
    const m = (marker || "").toLowerCase();
    if (/(pm|مساء|بالليل|العصر|المغرب)/.test(m) && h < 12) return h + 12;
    if (/(am|الصبح|صباحا)/.test(m) && h === 12) return 0;
    if (/الظهر/.test(m) && h < 12) return h + 12;
    return h;
  };
  if (clock) {
    const h = applyMeridiem(Number(clock[1]), clock[3]);
    const min = Number(clock[2] ?? 0);
    if (h <= 23 && min <= 59) time_of_day = `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
  } else if (hourWord) {
    const h = applyMeridiem(HOUR_WORDS[hourWord[1]] ?? 9, hourWord[2]);
    time_of_day = `${String(h).padStart(2, "0")}:00`;
  }
  let day_of_week: number | undefined;
  if (interval_hours === 168) {
    for (const [re, day] of WEEKDAY_WORDS) if (re.test(raw)) { day_of_week = day; break; }
    // create_routine refuses a named weekday with no clock time; without a
    // time we keep the weekday out of title/goal and let it run weekly.
    if (day_of_week !== undefined && !time_of_day) day_of_week = undefined;
  }
  // Task phrase: strip command + schedule words, keep what to be reminded of.
  const task = raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/(فكّرني|فكرني|ذكّرني|ذكرني|اعمل|اعملي|أنشئ|انشئ|جدول|روتين|تذكير|remind me|reminder|routine|schedule|create|set up)/gi, " ")
    .replace(/(كل يوم|يومياً|يومي|كل أسبوع|كل اسبوع|أسبوعي|اسبوعي|كل ساعة|every day|daily|every week|weekly|every hour)/gi, " ")
    .replace(/كل\s+\d+\s*(دقيقة|دقائق|دقايق|ساعة|ساعات)/g, " ")
    .replace(/every\s+\d+\s*(minutes?|mins?|hours?)/gi, " ")
    .replace(/(?:الساعة|الساعه|at)\s+\d{1,2}(?::\d{2})?\s*(الصبح|صباحا|صباحاً|am|بالليل|مساء|مساءً|pm|الظهر|العصر|المغرب)?/gi, " ")
    .replace(/(?:الساعة|الساعه)\s+(واحدة|اتنين|اثنين|تلاتة|ثلاثة|أربعة|اربعة|خمسة|ستة|سبعة|تمانية|ثمانية|تسعة|عشرة|حداشر|اتناشر)\s*(الصبح|صباحا|بالليل|مساء|الظهر|العصر|المغرب)?/g, " ")
    .replace(/(الأحد|الاحد|الاتنين|الاثنين|الإثنين|التلات|الثلاثاء|الأربع|الأربعاء|الخميس|الجمعة|السبت|sunday|monday|tuesday|wednesday|thursday|friday|saturday)/gi, " ")
    .replace(/[،,.!؟?؛:]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const base = task || (ar ? "التذكير المطلوب" : "the requested reminder");
  return {
    // Title capped at 8 words; goal is the FULL task, never truncated/padded (Dec 28).
    title: base.split(/\s+/).filter(Boolean).slice(0, 8).join(" "),
    goal: base,
    ...(interval_minutes ? { interval_minutes } : { interval_hours: interval_hours ?? 24 }),
    ...(time_of_day ? { time_of_day } : {}),
    ...(day_of_week !== undefined ? { day_of_week } : {}),
  };
}

/** Internal instruction/directive lines that must NEVER reach the user.
 *  Live Dec 19: a failed final step dumped raw search evidence — including
 *  "[Server already ran… Answer ONLY from those sources…]" instruction
 *  text — straight into chat. Evidence is sanitized line-by-line here. */
const INTERNAL_LINE = /(server already ran|answer only from|never invent|cite them as|do not (?:call|repeat|claim|present)|not executed|self-check|alternative route|tool output truncated|output shortened|earlier conversation recap|not finished yet|verification|system prompt|tool_call|function_call)/i;

export function sanitizeEvidenceForUser(name: string, result: string): string {
  let text = stripDataBlobs(String(result ?? ""));
  // Drop bracketed instruction blocks wholesale: [Server already ran …],
  // [Not finished yet: …] etc. are directives to the model, not findings.
  text = text.replace(/\[(?:server already|not finished|earlier conversation|the user just sent)[\s\S]*?\]\s*/gi, "");
  const lines = text.split("\n").filter((l) => !INTERNAL_LINE.test(l));
  text = lines.join("\n").trim();
  if (["web_search", "news_search", "read_url"].includes(name)) {
    // Search/read evidence renders as a clean source list only — titles
    // and links the user can open, never the raw result payload.
    const seen = new Set<string>(); const items: string[] = [];
    for (const m of text.matchAll(/\[([^\]]{3,160})\]\((https?:\/\/[^)\s]+)\)/g)) {
      if (seen.has(m[2])) continue; seen.add(m[2]);
      items.push(`- [${m[1].trim()}](${m[2]})`);
      if (items.length >= 8) break;
    }
    if (items.length < 8) for (const m of text.matchAll(/(?:^|\n)\s*(?:[-*]\s*)?(?:\[\d+\]\s*)?([^\n]{3,160})\n\s*URL:\s*(https?:\/\/\S+)/g)) {
      if (seen.has(m[2])) continue; seen.add(m[2]);
      items.push(`- [${m[1].trim()}](${m[2]})`);
      if (items.length >= 8) break;
    }
    if (items.length) return items.join("\n");
    // No parseable sources: fall through to short cleaned text below.
  }
  // Non-search evidence (calculate/run_code/create_routine): short cleaned
  // result only, JSON payloads never shown raw.
  if (/^\s*[{[]/.test(text)) return "";
  return text.slice(0, 1200).trim();
}

/**
 * Honest salvage answer when the model/provider dies AFTER real tool work
 * succeeded and automatic finalization retries are exhausted: deliver the
 * sanitized evidence that exists and say plainly what did not finish —
 * never raw tool/source/instruction text, never a completion claim, and
 * never "say continue" (resuming is the system's job, not the user's).
 */
export function salvageAnswerText(input: {
  lang: "ar" | "en";
  evidence: Array<{ name: string; result: string }>;
  fileRequested?: boolean;
}): string {
  const ar = input.lang === "ar";
  const blocks = input.evidence
    .slice(-3)
    .map((e) => sanitizeEvidenceForUser(e.name, e.result))
    .filter(Boolean);
  const head = ar
    ? `معلش، حصلت مشكلة عندي في آخر خطوة ومقدرتش أكمل الصياغة${input.fileRequested ? " ولا أجهز الملف" : ""}، بس اللي اتجمع فعلًا من شغلك موجود هنا:\n\n`
    : `Sorry — something broke on my side at the last step and I couldn't finish the write-up${input.fileRequested ? " or prepare the file" : ""}, but what I actually gathered for your request is here:\n\n`;
  return head + blocks.join("\n\n");
}
