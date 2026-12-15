/** @doc Formats web search / news / read-page results as citable sources for
 * the model, and — because a prompt instruction alone does not make a model
 * cite (live AI-news answer shipped with no links at all) — extracts those
 * sources back out of tool results server-side so the loop can append a
 * sources list deterministically when the final answer carries none. */

/** Reminder appended to search/read results so sources survive into the reply. */
export const SOURCE_CITATION_NOTE =
  "Cite your sources in the reply: link every fact you take from the sources above inline as a Markdown link [source title](URL) using the exact title and URL given, and end with a short sources list (\"Sources:\" / \"المصادر:\", in the user's language) of the sources you actually used. Never invent a title or URL, and never present searched facts without their source link.";

/** One citable source a search/read tool actually returned. */
export interface SearchSource {
  title: string;
  url: string;
}

/**
 * Tools whose results are external facts that must be citable in the reply:
 * the loop's built-ins plus the catalogue/extra search tools. The catalogue
 * ones return raw JSON ({title, url} rows) with no citation note of their
 * own, which is one way sources used to reach the model unlabelled and then
 * vanish from the answer.
 */
export const SOURCE_TOOL_NAMES = new Set([
  "web_search", "news_search", "read_url", "deep_research",
  "hacker_news", "wikipedia", "news_feed",
  "github_search", "stackoverflow_search", "arxiv_search", "book_search",
  "crossref_search", "pubmed_search", "wikidata_search", "app_store_search",
]);

export function isSourceTool(name: string): boolean {
  return SOURCE_TOOL_NAMES.has(name);
}

/** A URL the chat UI will actually render as a source link (ChatLink drops
 * non-http and credential-bearing URLs to plain text, so never cite those). */
export function isCitableUrl(raw: string): boolean {
  try {
    const url = new URL(String(raw ?? "").trim());
    return (url.protocol === "http:" || url.protocol === "https:")
      && !url.username && !url.password && url.hostname.includes(".");
  } catch {
    return false;
  }
}

function hostOf(url: string): string {
  try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; }
}

function cleanTitle(raw: unknown, url: string): string {
  const title = String(raw ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  return title || hostOf(url);
}

/**
 * `[title](url)` that survives Markdown, the chat renderer and the voice
 * speech cleaner: brackets in the title become parentheses (a raw `]` ends
 * the link text early) and characters that break a link destination —
 * spaces, parentheses (common in Wikipedia URLs), angle brackets — are
 * percent-encoded instead of truncating the href at the first `)`.
 */
export function markdownSourceLink(source: SearchSource): string {
  const title = cleanTitle(source.title, source.url).replace(/\[/g, "(").replace(/\]/g, ")");
  const url = String(source.url).trim()
    .replace(/ /g, "%20").replace(/\(/g, "%28").replace(/\)/g, "%29")
    .replace(/</g, "%3C").replace(/>/g, "%3E").replace(/\|/g, "%7C");
  return `[${title}](${url})`;
}

/**
 * Search/news results as numbered sources for the model: title and URL are
 * always carried (title falls back to the host), each with a ready-made
 * "Cite as" Markdown link the model can copy verbatim — the chat UI renders
 * those as source capsules.
 */
/** Publication date of a search row (ISO or RFC-822), as epoch ms or null. */
export function sourceDateMs(row: { date?: string; snippet?: string }): number | null {
  const raw = String(row.date ?? "").trim();
  if (raw) {
    const at = Date.parse(raw);
    if (Number.isFinite(at)) return at;
  }
  // Some feeds bury the date in the snippet ("Source · Tue, 01 Apr 2025 …").
  const inSnippet = /(\d{4}-\d{2}-\d{2}|\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4})/i.exec(String(row.snippet ?? ""));
  if (inSnippet) {
    const at = Date.parse(inSnippet[1]);
    if (Number.isFinite(at)) return at;
  }
  return null;
}

/** Newest first; undated rows keep their relative order after dated ones. */
export function sortFreshFirst<T extends { date?: string; snippet?: string }>(results: T[]): T[] {
  return results
    .map((row, i) => ({ row, i, at: sourceDateMs(row) }))
    .sort((a, b) => (b.at ?? -Infinity) - (a.at ?? -Infinity) || a.i - b.i)
    .map((x) => x.row);
}

/**
 * News freshness gate (live Dec 15: 2023 stories presented as today's
 * news): when any row is within the window, rows older than it are dropped
 * outright; when EVERY dated row is old they are kept but formatSearchResults
 * labels them OLD so the model must not present them as fresh.
 */
export function filterStaleNews<T extends { date?: string; snippet?: string }>(results: T[], maxAgeDays = 14, now = Date.now()): T[] {
  const cutoff = now - maxAgeDays * 86_400_000;
  const dated = results.map((row) => ({ row, at: sourceDateMs(row) }));
  const hasFresh = dated.some((x) => x.at !== null && x.at >= cutoff);
  if (!hasFresh) return sortFreshFirst(results);
  return sortFreshFirst(dated.filter((x) => x.at === null || x.at >= cutoff).map((x) => x.row));
}

export function formatSearchResults(results: Array<{ title?: string; url?: string; snippet?: string; date?: string }>, now = Date.now()): string {
  const usable = results.filter((x) => isCitableUrl(String(x.url ?? "")));
  if (!usable.length) return "";
  const lines = usable.map((x, i) => {
    const url = String(x.url).trim();
    const title = cleanTitle(x.title, url);
    const snippet = String(x.snippet ?? "").replace(/\s+/g, " ").trim();
    const at = sourceDateMs(x);
    // Every source carries its date into the model's view; an old story is
    // labelled OLD in-line so it can never be sold as today's news.
    const dateLine = at !== null
      ? `\n  Date: ${new Date(at).toISOString().slice(0, 10)}${now - at > 14 * 86_400_000 ? " (OLD — not fresh news; never present as today's/latest news, and state its date if you mention it)" : ""}`
      : "";
    return `- [${i + 1}] ${title}\n  URL: ${url}${dateLine}\n  Cite as: ${markdownSourceLink({ title, url })}${snippet ? `\n  ${snippet}` : ""}`;
  });
  return `${lines.join("\n")}\n\n${SOURCE_CITATION_NOTE}`;
}

/** A read page with its source header, so facts from it can be cited. */
export function formatReadPage(url: string, title: string, text: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  const cite = isCitableUrl(url) ? `\nCite as: ${markdownSourceLink({ title: clean, url })}` : "";
  return `Source: ${clean ? `${clean} — ` : ""}${url}${cite}\n${SOURCE_CITATION_NOTE}\n\n${text}`;
}

/** Comparison key so a model-cited variant (www, trailing slash, utm
 * parameters, percent-encoding) still counts as citing that source. */
function sourceKey(raw: string): string {
  try {
    const url = new URL(String(raw).trim());
    for (const key of [...url.searchParams.keys()]) {
      if (/^utm_/i.test(key)) url.searchParams.delete(key);
    }
    const path = decodeURIComponent(url.pathname).replace(/\/+$/, "");
    const query = url.searchParams.toString();
    return `${url.hostname.replace(/^www\./, "").toLowerCase()}${path}${query ? `?${query}` : ""}`;
  } catch {
    return String(raw).trim().toLowerCase();
  }
}

function pushSource(out: SearchSource[], seen: Set<string>, title: unknown, url: unknown): void {
  const href = String(url ?? "").trim().replace(/[)\].,;]+$/, "");
  if (!isCitableUrl(href)) return;
  const key = sourceKey(href);
  if (seen.has(key)) return;
  seen.add(key);
  out.push({ title: cleanTitle(title, href), url: href });
}

/** Sources inside a JSON tool result: {title|name|label|repo, url|link}
 * rows, a single wikipedia-style object, crossref DOIs, or a bare URL list
 * (pubmed_search). Depth-bounded; only called for source tools. */
function collectJsonSources(value: unknown, out: SearchSource[], seen: Set<string>, depth: number): void {
  if (depth > 3 || out.length >= 20) return;
  if (typeof value === "string") {
    if (isCitableUrl(value)) pushSource(out, seen, "", value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectJsonSources(item, out, seen, depth + 1);
    return;
  }
  if (!value || typeof value !== "object") return;
  const row = value as Record<string, unknown>;
  const title = row.title ?? row.name ?? row.label ?? row.repo;
  const href = row.url ?? row.link ?? row.href;
  if (typeof href === "string") pushSource(out, seen, title, href);
  else if (typeof row.doi === "string" && row.doi.trim()) {
    pushSource(out, seen, title, `https://doi.org/${row.doi.trim()}`);
  }
  for (const nested of Object.values(row)) {
    if (nested && typeof nested === "object") collectJsonSources(nested, out, seen, depth + 1);
  }
}

/** The leading JSON value of a string, or "" when it does not start with one. */
function jsonPrefix(text: string): string {
  if (!text.startsWith("[") && !text.startsWith("{")) return "";
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === "\"") inString = false;
      continue;
    }
    if (ch === "\"") inString = true;
    else if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") {
      if (--depth === 0) return text.slice(0, i + 1);
    }
  }
  return "";
}

/**
 * Every citable source one tool result carried, in result order. Parses the
 * formats the search tools actually emit: numbered search results, the
 * read-page source header, deep_research's trailing sources list (or its
 * inline citations when that list was truncated away), and the catalogue
 * tools' raw JSON rows. Non-source tools and error/empty results yield [].
 */
export function extractToolSources(name: string, result: string): SearchSource[] {
  if (!isSourceTool(name) || !result) return [];
  const out: SearchSource[] = [];
  const seen = new Set<string>();

  // Numbered results from formatSearchResults (web_search / news_search).
  for (const m of result.matchAll(/^- \[\d+\] (.+)\n\s+URL: (\S+)$/gm)) {
    pushSource(out, seen, m[1], m[2]);
  }
  // Read-page header from formatReadPage (read_url, built-in and catalogue).
  const header = /^Source: (?:(.+) — )?(https?:\/\/\S+)$/m.exec(result);
  if (header) pushSource(out, seen, header[1] ?? "", header[2]);

  if (name === "deep_research") {
    // The trailing list is authoritative; inline citations are the fallback
    // for a report whose list was clipped off (older results).
    const tail = result.split(/\nSources:\n/).pop() ?? "";
    const listed = [...tail.matchAll(/^- \[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/gm)];
    const links = listed.length ? listed : [...result.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)];
    for (const m of links) pushSource(out, seen, m[1], m[2]);
  }

  if (!out.length) {
    // Catalogue/extra tools return JSON; in a resumed transcript the result
    // may have the citation note (or a blocked/alternative note) appended,
    // so retry with just the leading JSON value (balanced-bracket scan —
    // the note itself contains brackets, so lastIndexOf would overshoot).
    const trimmed = result.trim();
    const candidates = [trimmed, jsonPrefix(trimmed)];
    for (const candidate of candidates) {
      if (!candidate.startsWith("[") && !candidate.startsWith("{")) continue;
      try {
        collectJsonSources(JSON.parse(candidate), out, seen, 0);
        if (out.length) break;
      } catch { /* not JSON: no sources to extract */ }
    }
  }
  return out.slice(0, 20);
}

/**
 * Sources a resumed background slice already gathered, rebuilt from its
 * checkpoint transcript (tool messages keep their result text; the call
 * that produced each one names the tool). Read/deep-research sources come
 * first: those are pages actually opened, ahead of search-result rows.
 */
export function sourcesFromToolTranscript(
  messages: Array<{ role?: string; content?: unknown; tool_calls?: Array<{ id?: string; function?: { name?: string } }>; tool_call_id?: string }>,
): { read: SearchSource[]; searched: SearchSource[] } {
  const read: SearchSource[] = [];
  const searched: SearchSource[] = [];
  const seen = new Set<string>();
  const toolByCallId = new Map<string, string>();
  for (const m of messages ?? []) {
    for (const call of m?.tool_calls ?? []) {
      if (call?.id && call?.function?.name) toolByCallId.set(call.id, call.function.name);
    }
  }
  for (const m of messages ?? []) {
    if (m?.role !== "tool" || typeof m.content !== "string" || !m.tool_call_id) continue;
    const name = toolByCallId.get(m.tool_call_id) ?? "";
    const bucket = name === "read_url" || name === "deep_research" ? read : searched;
    for (const source of extractToolSources(name, m.content)) {
      const key = sourceKey(source.url);
      if (seen.has(key)) {
        // A page first seen as a search row and later actually opened is
        // promoted to the read bucket (it is the stronger citation).
        const at = bucket === read ? searched.findIndex((s) => sourceKey(s.url) === key) : -1;
        if (at >= 0) read.push(searched.splice(at, 1)[0]);
        continue;
      }
      seen.add(key);
      bucket.push(source);
    }
  }
  return { read, searched };
}

/** The citation reminder for the model's copy of a tool result, when the
 * result carried sources but no reminder of its own (catalogue JSON rows). */
export function citationNoteForTool(name: string, result: string, sources?: SearchSource[]): string {
  if (!isSourceTool(name) || result.includes(SOURCE_CITATION_NOTE)) return "";
  return (sources ?? extractToolSources(name, result)).length ? SOURCE_CITATION_NOTE : "";
}

/** Answers that honestly report finding nothing must not gain a sources
 * list implying the listed pages backed the reply. */
const NOTHING_FOUND = /(no (usable |relevant )?(results|sources|news|information) (were )?found|couldn'?t find (anything|any)|nothing (usable|relevant) (came up|found)|لم (أجد|يتم العثور)|لا توجد (نتائج|أخبار|مصادر)|ملقيتش|ما لقيتش|مفيش نتائج)/i;

/**
 * The sources block to append when the final answer cites none of the
 * sources its tools returned — "" when the answer already links at least
 * one of them (the model chose what it used; never pad with the rest),
 * when there is nothing to cite, or when the answer says nothing was
 * found. At most 5, in the order given (read pages first, then search
 * rows), labelled in the user's language.
 */
export function missingSourcesBlock(answer: string, sources: SearchSource[], lang?: "ar" | "en"): string {
  const text = String(answer ?? "");
  if (!text.trim() || !sources.length || NOTHING_FOUND.test(text)) return "";
  const unique: SearchSource[] = [];
  const seen = new Set<string>();
  for (const source of sources) {
    if (!isCitableUrl(source.url)) continue;
    const key = sourceKey(source.url);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(source);
  }
  if (!unique.length) return "";
  // Already cited? Any link in the answer (Markdown destination or bare
  // URL) that resolves to a returned source counts.
  const linked = new Set<string>();
  for (const m of text.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)) linked.add(sourceKey(m[1]));
  for (const m of text.matchAll(/https?:\/\/[^\s)\]]+/g)) linked.add(sourceKey(m[0]));
  if (unique.some((source) => linked.has(sourceKey(source.url)))) return "";
  const arabic = lang ? lang === "ar" : /[؀-ۿ]/.test(text);
  const items = unique.slice(0, 5).map((source) => `- ${markdownSourceLink(source)}`);
  return `\n\n${arabic ? "المصادر:" : "Sources:"}\n${items.join("\n")}`;
}

/** `answer` with the missing sources block appended (unchanged when the
 * answer already cites a returned source). */
export function appendSourcesIfMissing(answer: string, sources: SearchSource[], lang?: "ar" | "en"): string {
  const block = missingSourcesBlock(answer, sources, lang);
  return block ? `${String(answer).trimEnd()}${block}` : answer;
}
