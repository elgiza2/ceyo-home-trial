/** Turns stored `[[speaker: Name]]` markers into plain "Name: …" labels so a group
 *  member can tell which teammate wrote each part of an earlier reply. */
export function labelSpeakers(text: string) {
  return text.replace(/\[\[speaker:\s*([^\]]*?)\s*\]\]\s*/g, (_m, name: string) => `${name.trim() || "Teammate"}: `).trim();
}

/** Storage/display speaker markers must never become model instructions.
 *  In group chats (`speakerLabels`) they become plain name labels instead of being dropped.
 *  The newest user message keeps its attached photos as image parts so the model can see them. */
/** A stored handoff result carries the live browser URL for the UI card;
 *  it is a session secret and must never re-enter the model's context via
 *  an interrupted-run resume. */
export function stripLiveBrowserUrl(result: string): string {
  if (!result.includes("browser_handoff") && !result.includes("\"computer\"")) return result;
  try {
    const parsed = JSON.parse(result);
    if (!parsed || typeof parsed !== "object" || parsed.widget !== "browser_handoff" && parsed.widget !== "computer") return result;
    const { url: _top, data, ...rest } = parsed;
    const { url: _live, ...safeData } = (data ?? {}) as Record<string, unknown>;
    return JSON.stringify({ ...rest, data: safeData });
  } catch { return result; }
}

/** What an interrupted attempt already did (its text and tool results), so a resumed reply continues instead of starting over. */
export function interruptedProgress(transcript: unknown): string {
  if (!Array.isArray(transcript)) return "";
  const lines: string[] = [];
  for (const e of transcript as { type?: string; parts?: { text?: string }[]; part?: { tool_name?: string; result?: string; status?: string } }[]) {
    if (e?.type === "agent.message") { const t = (e.parts || []).map((p) => p?.text || "").join("").trim(); if (t) lines.push(t.slice(0, 1200)); }
    else if (e?.type === "agent.tool_result" && e.part?.tool_name) lines.push(`[${e.part.tool_name} ${e.part.status || "ok"}] ${stripLiveBrowserUrl(String(e.part.result || "")).slice(0, 600)}`);
  }
  const text = lines.join("\n").slice(-6000);
  return text ? `[My previous attempt was cut off. Progress so far:]\n${text}` : "";
}

const FAILURE_NOTE = /^(Something went wrong and I couldn't finish|No answer was completed|The task hit the time limit)/;
/** Stored history is re-sent every turn: cap each row and strip embedded
 *  base64 blobs so one huge browser-task conversation cannot poison every
 *  later reply in it. Failure notes are dropped, not fed back to the model. */
export function sanitizeStoredContent(content: string, max = 6000): string {
  const clean = content.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]{200,}/gi, "[embedded file omitted]");
  if (clean.length <= max) return clean;
  if (max < 1000) return `${clean.slice(0, Math.max(0, max - 1))}…`;
  return `${clean.slice(0, max - 500)}\n…[earlier message shortened]…\n${clean.slice(-400)}`;
}

export function normalizeChatHistory(rows: { id?: string; role: string; content: string; created_at?: string; metadata?: unknown }[], opts: { speakerLabels?: boolean } = {}) {
  // Canonical order first (newest first, id tie-break — the same key the
  // chat UI sorts by), so a caller handing over rows in arrival order can
  // never make the model read the conversation backwards or shuffled.
  if (rows.length > 1 && rows.every((r) => typeof r.created_at === "string" && r.created_at)) {
    rows = [...rows].sort((a, b) => b.created_at!.localeCompare(a.created_at!) || String(b.id || "").localeCompare(String(a.id || "")));
  }
  // One row per message id: merged/replayed snapshots used to feed the
  // same old request to the model twice.
  const seenIds = new Set<string>();
  rows = rows.filter((row) => !row.id || (!seenIds.has(row.id) && (seenIds.add(row.id), true)));
  // A still-queued older user message gets its OWN claimed turn later;
  // folding it into this turn's context made the model answer the backlog
  // here and again in its own turn. The newest user row is this turn's
  // trigger and always stays, queued flag or not.
  const newestUser = rows.find((r) => r.role === "user");
  rows = rows
    // A deleted user message (tombstone) must not re-enter later context.
    .filter((row) => !(row.metadata as { deleted_at?: unknown } | null)?.deleted_at)
    // A reply still being written is not a finished answer: its partial
    // text must not re-enter context as if the bot already said it.
    .filter((row) => !(row.role === "assistant" && (row.metadata as { in_progress?: unknown } | null)?.in_progress === true))
    .filter((row) => !(row.role === "user" && row !== newestUser && (row.metadata as { queued?: unknown } | null)?.queued === true))
    .filter((row) => !(row.role === "assistant" && FAILURE_NOTE.test((row.content || "").trim())))
    .map((row) => ({ ...row, content: sanitizeStoredContent(row.content || "", row.role === "user" ? 8000 : 6000) }));
  rows = rows.map((row) => {
    const meta = row.metadata as { interrupted?: boolean; transcript?: unknown } | null;
    if (row.role !== "assistant" || !meta?.interrupted) return row;
    const progress = interruptedProgress(meta.transcript);
    return progress ? { ...row, content: progress, metadata: { ...meta, incomplete: false } } : row;
  });
  const list = [...rows].reverse().filter((row) => {
    const meta = row.metadata as { incomplete?: boolean } | null;
    return (row.content || (Array.isArray((row.metadata as {images?:unknown}|null)?.images) && ((row.metadata as {images:unknown[]}).images.length>0))) && !meta?.incomplete && ["user", "assistant"].includes(row.role);
  });
  // A resumed reply: the last thing is the cut-off progress, so ask to carry on from it.
  if (list.length && list[list.length - 1].role === "assistant" && (list[list.length - 1].metadata as { interrupted?: boolean } | null)?.interrupted) {
    list.push({ role: "user", content: "Continue the task from where it stopped. Don't repeat finished steps.", metadata: null });
  }
  const lastUser = list.map((r) => r.role).lastIndexOf("user");
  const latestImageRow = list.map((r,i)=>r.role==="user"&&Array.isArray((r.metadata as {images?:unknown}|null)?.images)&&((r.metadata as {images:unknown[]}).images.length>0)?i:-1).filter(i=>i>=0).pop() ?? -1;
  return list.map((row, i) => {
    const actionResult = (row.metadata as { action_result?: unknown } | null)?.action_result;
    if (row.role === "assistant" && typeof actionResult === "string") {
      const body = opts.speakerLabels ? labelSpeakers(row.content) : row.content.replace(/\[\[speaker:[^\]]*\]\]/g, "").trim();
      return { role: row.role, content: `${body}\nResult: ${actionResult}`, metadata: row.metadata };
    }
    if (row.role === "assistant") return { role: row.role, content: opts.speakerLabels ? labelSpeakers(row.content) : row.content.replace(/\[\[speaker:[^\]]*\]\]/g, "").trim(), metadata: row.metadata };
    const images = (row.metadata as { images?: unknown } | null)?.images;
    const pics = Array.isArray(images) ? images.filter((u): u is string => typeof u === "string" && /^(data:image\/|https:)/.test(u)).slice(0, 4) : [];
    if (i === latestImageRow && i === lastUser && pics.length) return { role: row.role, content: [{ type: "text", text: row.content }, ...pics.map((url) => ({ type: "image_url", image_url: { url } }))] as unknown as string, metadata: row.metadata };
    return { role: row.role, content: pics.length ? `${row.content}\n[${pics.length} photo(s) attached earlier]` : row.content, metadata: row.metadata };
  });
}

export type TurnContextRow = { id: string; role: string; content: string; created_at: string; metadata?: unknown };

/**
 * Rows that form ONE turn's context, bound to the trigger actually being
 * answered. Rows are newest-first (as loaded).
 *
 * - With a persisted checkpoint summary, rows at/before the checkpoint are
 *   already inside the summary and must not be re-sent under it — the old
 *   "empty after checkpoint ⇒ full history" fallback duplicated the whole
 *   conversation. The trigger itself always stays: a queued message can
 *   predate a checkpoint saved mid-run, and dropping it would leave the
 *   model with a summary and no current request.
 * - An explicit trigger older than the newest user message (queued turn)
 *   truncates everything after it: later messages get their own turns.
 *   Without an explicit trigger the newest user message is the trigger
 *   and rows after it (a background result that just landed) stay context.
 */
export function selectTurnContextRows<T extends TurnContextRow>(
  rows: T[],
  opts: { summary?: string; summaryAt?: string; triggerMessageId?: string },
): { rows: T[]; trigger: T | undefined; latestUser: T | undefined } {
  const alive = (r: T) => r.role === "user" && !(r.metadata as { deleted_at?: unknown } | null)?.deleted_at;
  const latestUser = rows.find(alive);
  const explicit = opts.triggerMessageId ? rows.find((r) => r.id === opts.triggerMessageId && alive(r)) : undefined;
  const trigger = explicit || latestUser;
  let selected = rows;
  if (opts.summary && opts.summaryAt) {
    const at = opts.summaryAt;
    selected = selected.filter((r) => r.created_at > at || r.id === trigger?.id);
  }
  if (explicit && latestUser && explicit.id !== latestUser.id) {
    selected = selected.filter((r) => r.created_at < explicit.created_at || r.id === explicit.id);
  }
  return { rows: selected, trigger, latestUser };
}
