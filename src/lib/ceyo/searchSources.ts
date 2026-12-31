/** @doc Formats web search / news / read-page results as citable sources for
 * the model, and — because a prompt instruction alone does not make a model
 * cite (live AI-news answer shipped with no links at all) — extracts those
 * sources back out of tool results server-side so the loop can append a
 * sources list deterministically when the final answer carries none. */

/** Reminder appended to search/read results so sources survive into the reply. */
export const SOURCE_CITATION_NOTE =
  "Cite your sources in the reply: link every fact you take from the sources above inline as a Markdown link [source title](URL) using the exact title and URL given, and end with a short sources list (\"Sources:\" / \"المصادر:\", in the user's language) of the sources you actually used. Never invent a title or URL, and never present searched facts without their source link.";

/** One citable source a search/read tool actually returned. `date` is the
 * publication date (YYYY-MM-DD) when the tool result carried one, so the
 * appended sources list can show it instead of implying fresh backing. */
export interface SearchSource {
  title: string;
  url: string;
  date?: string;
}

/** A search row that may carry a publication date in some field. */
export interface DatedSearchRow {
  title?: string;
  url?: string;
  snippet?: string;
  date?: string;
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
/** News window: a dated source older than this is OLD, never "latest". */
export const NEWS_MAX_AGE_DAYS = 14;
/** Clock-skew allowance: a date slightly ahead of now is still fresh;
 * further ahead is a broken/spam date, not tomorrow's headline. */
export const NEWS_FUTURE_TOLERANCE_MS = 36 * 3_600_000;

const DAY_MS = 86_400_000;

/** Arabic-Indic / Eastern digits to Western, so date parsing sees numbers. */
function westernDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
}

const RELATIVE_UNITS: Record<string, number> = {
  minute: 60_000, hour: 3_600_000, day: DAY_MS, week: 7 * DAY_MS,
  month: 30 * DAY_MS, year: 365 * DAY_MS,
  "دقيقة": 60_000, "دقيقه": 60_000, "دقائق": 60_000,
  "ساعة": 3_600_000, "ساعه": 3_600_000, "ساعات": 3_600_000,
  "يوم": DAY_MS, "أيام": DAY_MS, "ايام": DAY_MS,
  "أسبوع": 7 * DAY_MS, "اسبوع": 7 * DAY_MS, "أسابيع": 7 * DAY_MS, "اسابيع": 7 * DAY_MS,
  "شهر": 30 * DAY_MS, "أشهر": 30 * DAY_MS, "اشهر": 30 * DAY_MS, "شهور": 30 * DAY_MS,
  "سنة": 365 * DAY_MS, "سنه": 365 * DAY_MS, "سنوات": 365 * DAY_MS,
  "عام": 365 * DAY_MS, "أعوام": 365 * DAY_MS, "اعوام": 365 * DAY_MS,
};

/** "3 years ago" / "قبل ٣ سنوات" / "منذ يومين" / "yesterday" as epoch ms.
 * `allowToday` is only for a provider `date` field ("today" there is an age);
 * in a snippet/title "today" is the article's own today, which may be 2023. */
function relativeDateMs(text: string, now: number, allowToday = false): number | null {
  const t = westernDigits(text);
  if (/\bjust now\b/i.test(t) || /(منذ قليل|قبل قليل|قبل لحظات|منذ لحظات)/.test(t)) return now;
  if (allowToday && (/^\s*(today|now)\s*$/i.test(t) || /^\s*(اليوم|النهاردة|النهارده|الآن|الان)\s*$/.test(t))) return now;
  if (/\byesterday\b/i.test(t) || /(أمس|امس|امبارح|البارحة|البارحه)/.test(t)) return now - DAY_MS;
  const compact = /\b(\d+)\s*(m|min|mins|h|hr|hrs|d|w)\s+ago\b/i.exec(t);
  if (compact) {
    const unitMs = { m: 60_000, min: 60_000, mins: 60_000, h: 3_600_000, hr: 3_600_000, hrs: 3_600_000, d: DAY_MS, w: 7 * DAY_MS }[compact[2].toLowerCase()];
    if (unitMs) return now - Number(compact[1]) * unitMs;
  }
  const dual = /(?:قبل|منذ)\s+(دقيقتين|ساعتين|يومين|أسبوعين|اسبوعين|شهرين|سنتين|عامين)/.exec(t);
  if (dual) {
    const unit = { "دقيقتين": "دقيقة", "ساعتين": "ساعة", "يومين": "يوم", "أسبوعين": "أسبوع", "اسبوعين": "أسبوع", "شهرين": "شهر", "سنتين": "سنة", "عامين": "عام" }[dual[1]];
    if (unit) return now - 2 * RELATIVE_UNITS[unit];
  }
  const en = /\b(\d+|a|an)\s+(minute|hour|day|week|month|year)s?\s+ago\b/i.exec(t);
  if (en) return now - (en[1] === "a" || en[1] === "an" ? 1 : Number(en[1])) * RELATIVE_UNITS[en[2].toLowerCase()];
  const ar = new RegExp(`(?:قبل|منذ)\\s+(\\d+)?\\s*(${Object.keys(RELATIVE_UNITS).filter((k) => /[^a-z]/.test(k)).join("|")})`).exec(t);
  if (ar) return now - (ar[1] ? Number(ar[1]) : 1) * RELATIVE_UNITS[ar[2]];
  return null;
}

const AR_MONTHS: Record<string, number> = {
  "يناير": 0, "فبراير": 1, "مارس": 2, "أبريل": 3, "ابريل": 3, "مايو": 4, "يونيو": 5,
  "يوليو": 6, "أغسطس": 7, "اغسطس": 7, "سبتمبر": 8, "أكتوبر": 9, "اكتوبر": 9,
  "نوفمبر": 10, "ديسمبر": 11,
  // Levantine month names (Syrian/Lebanese/Jordanian/Palestinian press).
  "كانون الثاني": 0, "شباط": 1, "آذار": 2, "اذار": 2, "نيسان": 3, "أيار": 4, "ايار": 4,
  "حزيران": 5, "تموز": 6, "آب": 7, "أيلول": 8, "ايلول": 8, "تشرين الأول": 9,
  "تشرين الاول": 9, "تشرين الثاني": 10, "كانون الأول": 11, "كانون الاول": 11,
};

/** An explicit calendar date buried in free text, as epoch ms or null. */
function explicitDateMs(text: string, now = Date.now()): number | null {
  const t = westernDigits(text);
  const named = /(\d{4}-\d{2}-\d{2}|\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{1,2},? \d{4})/i.exec(t);
  if (named) {
    const at = Date.parse(named[1]);
    if (Number.isFinite(at)) return at;
  }
  // Arabic full dates: "15 ديسمبر 2026" / "ديسمبر 15، 2026" / "١٥ كانون الأول ٢٠٢٦"
  // (digits already westernised). This is how Arabic press actually dates
  // stories; missing it left Arabic rows undated and therefore "fresh".
  const arMonths = Object.keys(AR_MONTHS).join("|");
  const arFull = new RegExp(`(\\d{1,2})\\s+(${arMonths})\\s+(\\d{4})`).exec(t)
    ?? new RegExp(`(${arMonths})\\s+(\\d{1,2})[،,]?\\s+(\\d{4})`).exec(t);
  if (arFull) {
    const dayFirst = /^\d/.test(arFull[1]);
    const day = Number(dayFirst ? arFull[1] : arFull[2]);
    const month = AR_MONTHS[dayFirst ? arFull[2] : arFull[1]];
    const year = Number(arFull[3]);
    if (day >= 1 && day <= 31 && month !== undefined) return Date.UTC(year, month, day);
  }
  // "May 2023" / "مايو 2023": month precision still proves a story is old.
  const monthYear = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{4})\b/i.exec(t);
  if (monthYear) {
    const month = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(monthYear[1].toLowerCase()) / 3;
    return Date.UTC(Number(monthYear[2]), month, 1);
  }
  const arMonthYear = new RegExp(`(${arMonths})\\s+(\\d{4})`).exec(t);
  if (arMonthYear) return Date.UTC(Number(arMonthYear[2]), AR_MONTHS[arMonthYear[1]], 1);
  // Y.m.d / Y-m-d with single digits, and dotted d.m.Y (the Arabic/European
  // convention for dotted dates).
  const ymd = /\b(\d{4})[-.](\d{1,2})[-.](\d{1,2})\b/.exec(t);
  if (ymd) return Date.UTC(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
  const dotted = /\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/.exec(t);
  if (dotted && Number(dotted[2]) >= 1 && Number(dotted[2]) <= 12) {
    return Date.UTC(Number(dotted[3]), Number(dotted[2]) - 1, Number(dotted[1]));
  }
  // d/m/Y or m/d/Y: exact when one side is unambiguous (> 12). When both
  // sides are ≤ 12 the day/month order is unknowable, but the YEAR alone
  // still proves a past-year story old (and a future-year one future) —
  // returning null there is how "05/06/2023" read as undated/fresh.
  const slash = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(t);
  if (slash) {
    const a = Number(slash[1]); const b = Number(slash[2]); const year = Number(slash[3]);
    if (a > 12 && b >= 1 && b <= 12) return Date.UTC(year, b - 1, a);
    if (b > 12 && a >= 1 && a <= 12) return Date.UTC(year, a - 1, b);
    if (a >= 1 && a <= 12 && b >= 1 && b <= 12 && year !== new Date(now).getUTCFullYear()) {
      return Date.UTC(year, 0, 1);
    }
  }
  return null;
}

/** A date stamped into the URL itself: /2023/05/01/, /2023-05-01-gold,
 * slug-2023-05-01, /20230501/, ?date=2023-05-01, or a past-year /2023/05/
 * archive stamp (month precision only ever proves OLD, never fresh). */
function urlDateMs(url: string, now = Date.now()): number | null {
  const u = String(url ?? "");
  const valid = (year: number, month: number, day: number) => {
    const at = Date.UTC(year, month - 1, day);
    const d = new Date(at);
    // Reject overflow dates (2023/02/31 rolls into March).
    return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day ? at : null;
  };
  const m = /[-_/](19\d{2}|20\d{2})[-_/](0?[1-9]|1[0-2])[-_/](0?[1-9]|[12]\d|3[01])(?:[-_/?#]|$)/.exec(u)
    ?? /[?&](?:date|published|pubdate|published_date)=(19\d{2}|20\d{2})-(0?[1-9]|1[0-2])-(0?[1-9]|[12]\d|3[01])\b/i.exec(u)
    ?? /\/(19\d{2}|20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])(?:[-_/?#]|$)/.exec(u);
  if (m) return valid(Number(m[1]), Number(m[2]), Number(m[3]));
  const yearMonth = /\/(19\d{2}|20\d{2})\/(0?[1-9]|1[0-2])\/(?!\d)/.exec(u);
  if (yearMonth && Number(yearMonth[1]) < new Date(now).getUTCFullYear()) {
    return Date.UTC(Number(yearMonth[1]), Number(yearMonth[2]) - 1, 1);
  }
  return null;
}

/**
 * Publication date of a search row as epoch ms, or null when truly unknown.
 * Providers bury it everywhere: an ISO/RFC-822/epoch `date` field, a relative
 * age in the snippet ("3 years ago", "قبل ٣ سنوات" — how Brave/Google rows
 * actually arrive), an explicit date in the snippet, or a date stamped into
 * the URL. Missing any of these is how old stories read as undated — and
 * undated read as fresh.
 */
export function sourceDateMs(row: DatedSearchRow, now = Date.now()): number | null {
  const raw = westernDigits(String(row.date ?? "").trim());
  if (raw) {
    if (/^\d{10}$/.test(raw)) return Number(raw) * 1000;
    if (/^\d{13}$/.test(raw)) return Number(raw);
    const at = Date.parse(raw);
    if (Number.isFinite(at)) return at;
    const rel = relativeDateMs(raw, now, true) ?? explicitDateMs(raw, now);
    if (rel !== null) return rel;
  }
  const snippet = String(row.snippet ?? "");
  const fromSnippet = relativeDateMs(snippet, now) ?? explicitDateMs(snippet, now);
  if (fromSnippet !== null) return fromSnippet;
  const title = String(row.title ?? "");
  const fromTitle = relativeDateMs(title, now) ?? explicitDateMs(title, now);
  if (fromTitle !== null) return fromTitle;
  return urlDateMs(String(row.url ?? ""), now);
}

/** True when a dated row is inside the news window (and not future-dated). */
export function isFreshDated(at: number | null, maxAgeDays = NEWS_MAX_AGE_DAYS, now = Date.now()): boolean {
  return at !== null && at >= now - maxAgeDays * DAY_MS && at <= now + NEWS_FUTURE_TOLERANCE_MS;
}

/** Any row provably inside the news window? */
export function hasFreshNews<T extends DatedSearchRow>(results: T[], maxAgeDays = NEWS_MAX_AGE_DAYS, now = Date.now()): boolean {
  return results.some((row) => isFreshDated(sourceDateMs(row, now), maxAgeDays, now));
}

/** Freshest believable (not future-dated) publication time, or null. */
export function freshestDatedMs<T extends DatedSearchRow>(results: T[], now = Date.now()): number | null {
  let best: number | null = null;
  for (const row of results) {
    const at = sourceDateMs(row, now);
    if (at !== null && at <= now + NEWS_FUTURE_TOLERANCE_MS && (best === null || at > best)) best = at;
  }
  return best;
}

/**
 * Which of two news result sets to serve: a set with a provably fresh story
 * beats one without; an undated set (could be fresh, labelled unknown) beats
 * a provably stale-only set; otherwise the set whose freshest story is newer.
 * This is what stops a stale-only primary answer from blocking the fallback
 * source that actually has today's headlines.
 */
export function pickFresherNews<T extends DatedSearchRow>(primary: T[], fallback: T[], maxAgeDays = NEWS_MAX_AGE_DAYS, now = Date.now()): T[] {
  if (!fallback.length) return primary;
  if (!primary.length) return fallback;
  const tier = (rows: T[]) => hasFreshNews(rows, maxAgeDays, now) ? 3
    : rows.some((row) => sourceDateMs(row, now) === null) ? 2 : 1;
  const a = tier(primary); const b = tier(fallback);
  if (a !== b) return b > a ? fallback : primary;
  const fa = freshestDatedMs(primary, now); const fb = freshestDatedMs(fallback, now);
  return fb !== null && (fa === null || fb > fa) ? fallback : primary;
}

/** How many rows are provably inside the news window. */
export function freshDatedCount<T extends DatedSearchRow>(results: T[], maxAgeDays = NEWS_MAX_AGE_DAYS, now = Date.now()): number {
  return results.filter((row) => isFreshDated(sourceDateMs(row, now), maxAgeDays, now)).length;
}

const AGGREGATOR_HOSTS = new Set([
  "flipboard.com", "ground.news", "newsbreak.com", "smartnews.com",
  "bing.com", "search.brave.com", "duckduckgo.com",
]);

/**
 * An aggregator / topic / landing page rather than an article: a homepage,
 * a /news or /topic index, a Google News topic page (but NOT a dated
 * /rss/articles/ story link), an MSN/Yahoo/AOL news front, or a generic
 * "Latest AI News | Site" title. Undated rows like these were the English
 * failure mode — no date, no story, cited as if they were headlines.
 */
export function isAggregatorOrLandingPage(row: DatedSearchRow): boolean {
  let url: URL;
  try { url = new URL(String(row.url ?? "")); } catch { return false; }
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const segments = path.split("/").filter(Boolean);
  if (host === "news.google.com") return !path.startsWith("/rss/articles/");
  if (AGGREGATOR_HOSTS.has(host)) return true;
  if (host === "msn.com" || host.endsWith(".msn.com")) return segments.length <= 3 && !segments.some((s) => /^ar-/i.test(s));
  if ((host === "yahoo.com" || host.endsWith(".yahoo.com") || host === "aol.com")
    && (segments.length <= 2 || segments[1] === "topic" || segments[1] === "topics")) return true;
  if (path === "/") return true;
  if (segments.length === 1 && /^(news|latest|latest-news|top-stories|headlines|breaking|live|topics?|categories|category)$/i.test(segments[0])) return true;
  if (segments.length === 2 && /^(topics?|category|categories|tags?|search|section|sections)$/i.test(segments[0])) return true;
  const title = String(row.title ?? "").trim();
  if (/^(latest|breaking|top stories|headlines|news|live updates?)\b[^:]{0,70}(\||-|–|—|:)/i.test(title)) return true;
  if (/^(آخر|أحدث|اخر|احدث)\s+(الأخبار|الاخبار|أخبار|اخبار)\b/.test(title) && title.length <= 80) return true;
  return false;
}

/**
 * The searchable core of a news ask. "أحدث أخبار الذكاء الاصطناعي اليوم" and
 * "latest AI news today" carry filler that, fed verbatim to Google News RSS
 * with when:7d, collapses recall to a single stale hit; the core topic
 * ("الذكاء الاصطناعي" / "AI") is what the indexes actually match. Returns ""
 * for a bare "latest news" ask (top stories).
 */
export function cleanNewsTopic(topic: string): string {
  let t = String(topic ?? "").replace(/\s+/g, " ").trim().replace(/[؟?!.،,]+$/g, "").trim();
  for (let i = 0; i < 4 && t; i++) {
    const before = t;
    t = t
      .replace(/^(أحدث|آخر|اخر|احدث|جديد|أهم|اهم)\s+(الأخبار|الاخبار|أخبار|اخبار)?\s*(عن|حول|في)?\s*/u, "")
      .replace(/^(الأخبار|الاخبار|أخبار|اخبار)\s+(عن|حول|في)?\s*/u, "")
      .replace(/^(the\s+)?(latest|breaking|top|recent|today'?s)\s+((news|headlines|stories|updates?)\s+)?((on|about|in|for)\s+)?/i, "")
      .replace(/^(news|headlines)\s+(on|about|in|for)\s+/i, "")
      .trim();
    if (t === before) break;
  }
  for (let i = 0; i < 4 && t; i++) {
    const before = t;
    t = t
      .replace(/\s+(اليوم|النهاردة|النهارده|هذا الأسبوع|هذا الاسبوع|الآن|الان)$/u, "")
      .replace(/\s+(today|now|this week|latest|breaking)$/i, "")
      .replace(/\s+(news|headlines|الأخبار|الاخبار|أخبار|اخبار)$/iu, "")
      .trim();
    if (t === before) break;
  }
  if (/^(news|headlines|stories|updates?|latest|breaking|today|الأخبار|الاخبار|أخبار|اخبار|اليوم)$/iu.test(t)) return "";
  return t;
}

/** Arabic-script topic means Arabic news, whatever lang the model passed
 * (it regularly passes "en" for an Arabic ask, sending Google News to the
 * US edition where the Arabic query matches almost nothing). */
export function inferNewsLang(topic: string, lang?: string): string {
  if (/[؀-ۿ]/.test(String(topic ?? ""))) return "ar";
  const l = String(lang ?? "").trim().toLowerCase();
  return /^[a-z]{2}$/.test(l) ? l : "en";
}

/** Newest first: believable dated rows (newest→oldest), then undated
 * articles, then future-dated and undated aggregator/landing rows last. */
export function sortFreshFirst<T extends DatedSearchRow>(results: T[], now = Date.now()): T[] {
  return results
    .map((row, i) => {
      const at = sourceDateMs(row, now);
      const believable = at !== null && at <= now + NEWS_FUTURE_TOLERANCE_MS;
      const tier = believable ? 0 : at === null && !isAggregatorOrLandingPage(row) ? 1 : 2;
      return { row, i, tier, at: believable ? at : null };
    })
    .sort((a, b) => a.tier - b.tier || (b.at ?? -Infinity) - (a.at ?? -Infinity) || a.i - b.i)
    .map((x) => x.row);
}

/**
 * News freshness gate (live Dec 15: 2023 stories presented as today's
 * news): when any row is within the window, stale and future-dated rows are
 * dropped outright and undated rows sink below the dated ones (labelled
 * UNDATED by formatSearchResults); when NO row is provably fresh they are
 * kept but labelled OLD/UNDATED so the model must not present them as fresh.
 */
export function filterStaleNews<T extends DatedSearchRow>(results: T[], maxAgeDays = NEWS_MAX_AGE_DAYS, now = Date.now()): T[] {
  if (!hasFreshNews(results, maxAgeDays, now)) return sortFreshFirst(results, now);
  const kept = results.filter((row) => {
    const at = sourceDateMs(row, now);
    if (at !== null) return isFreshDated(at, maxAgeDays, now);
    // Undated aggregator/landing pages carry no story and no date; with
    // fresh dated headlines in hand they only dilute the answer.
    return !isAggregatorOrLandingPage(row);
  });
  return sortFreshFirst(kept, now);
}

/** Same-story key: normalised title without the "(Source)" / " - Source"
 * suffix aggregators append, so a Nimble row and its Google News twin merge. */
function storyTitleKey(title: unknown): string {
  return String(title ?? "").toLowerCase()
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/\s+[-–—|]\s+[^-–—|]{2,40}$/, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Merge news sets from every source instead of picking one wholesale (the
 * old pick-one behaviour served a lone stale Arabic hit, or undated English
 * aggregator pages, while the other source held today's dated headlines).
 * Dedupes by URL and by story title — a dated copy replaces an undated twin
 * — then applies the freshness gate, caps undated rows when fresh dated
 * headlines are plentiful, and caps the total.
 */
export function mergeNewsResults<T extends DatedSearchRow>(
  sets: T[][],
  limit = 12,
  maxAgeDays = NEWS_MAX_AGE_DAYS,
  now = Date.now(),
): T[] {
  const unique: T[] = [];
  const rank = (r: T) => {
    const at = sourceDateMs(r, now);
    return at === null ? 0 : isFreshDated(at, maxAgeDays, now) ? 2 : 1;
  };
  for (const row of sets.flat()) {
    if (!isCitableUrl(String(row.url ?? ""))) continue;
    const urlKey = sourceKey(String(row.url));
    const titleKey = storyTitleKey(row.title);
    const at = unique.findIndex((r) => sourceKey(String(r.url)) === urlKey
      || (titleKey !== "" && storyTitleKey(r.title) === titleKey));
    if (at < 0) unique.push(row);
    // Keep whichever copy proves its date; fresh beats stale beats undated.
    else if (rank(row) > rank(unique[at])) unique[at] = row;
  }
  const gated = filterStaleNews(unique, maxAgeDays, now);
  if (freshDatedCount(gated, maxAgeDays, now) < 3) return gated.slice(0, limit);
  let undatedKept = 0;
  return gated.filter((row) => {
    if (sourceDateMs(row, now) !== null) return true;
    return ++undatedKept <= 2;
  }).slice(0, limit);
}

export function formatSearchResults(results: DatedSearchRow[], now = Date.now()): string {
  const usable = results.filter((x) => isCitableUrl(String(x.url ?? "")));
  if (!usable.length) return "";
  const lines = usable.map((x, i) => {
    const url = String(x.url).trim();
    const title = cleanTitle(x.title, url);
    const snippet = String(x.snippet ?? "").replace(/\s+/g, " ").trim();
    const at = sourceDateMs(x, now);
    // Every source carries its date state into the model's view: old,
    // future-dated and undated stories are labelled in-line so none of them
    // can be sold as today's news (undated used to read as fresh).
    const dateLine = at === null
      ? "\n  Date: unknown (UNDATED — never present as today's/latest news; say its date is unknown if you mention it as news)"
      : `\n  Date: ${new Date(at).toISOString().slice(0, 10)}${at > now + NEWS_FUTURE_TOLERANCE_MS
        ? " (FUTURE-DATED — unreliable date; never present as today's/latest news)"
        : now - at > NEWS_MAX_AGE_DAYS * DAY_MS
          ? " (OLD — not fresh news; never present as today's/latest news, and state its date if you mention it)"
          : ""}`;
    return `- [${i + 1}] ${title}\n  URL: ${url}${dateLine}\n  Cite as: ${markdownSourceLink({ title, url })}${snippet ? `\n  ${snippet}` : ""}`;
  });
  const freshest = freshestDatedMs(usable, now);
  const undated = usable.filter((x) => sourceDateMs(x, now) === null).length;
  const header = `Results as of ${new Date(now).toISOString().slice(0, 10)} (freshest dated source: ${freshest !== null ? new Date(freshest).toISOString().slice(0, 10) : "none dated"}; ${undated} undated). NEVER present an OLD, FUTURE-DATED or UNDATED source as today's or the latest news — state its date, or that its date is unknown. If no source is from today/this week, say so plainly instead of calling the results the latest news.`;
  return `${header}\n${lines.join("\n")}\n\n${SOURCE_CITATION_NOTE}`;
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

function pushSource(out: SearchSource[], seen: Set<string>, title: unknown, url: unknown, dateMs?: number | null): void {
  const href = String(url ?? "").trim().replace(/[)\].,;]+$/, "");
  if (!isCitableUrl(href)) return;
  const key = sourceKey(href);
  const date = dateMs != null && Number.isFinite(dateMs) ? new Date(dateMs).toISOString().slice(0, 10) : undefined;
  if (seen.has(key)) {
    // A dated sighting of an already-seen source still contributes its date.
    const existing = out.find((s) => sourceKey(s.url) === key);
    if (existing && !existing.date && date) existing.date = date;
    return;
  }
  seen.add(key);
  out.push({ title: cleanTitle(title, href), url: href, ...(date ? { date } : {}) });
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
  const rawDate = row.date ?? row.published_date ?? row.publishedAt ?? row.published_at ?? row.updated;
  const dateMs = sourceDateMs({
    title: typeof title === "string" ? title : undefined,
    url: typeof href === "string" ? href : undefined,
    snippet: typeof row.snippet === "string" ? row.snippet : typeof row.description === "string" ? row.description : undefined,
    date: typeof rawDate === "string" || typeof rawDate === "number" ? String(rawDate) : undefined,
  });
  if (typeof href === "string") pushSource(out, seen, title, href, dateMs);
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

  // Numbered results from formatSearchResults (web_search / news_search),
  // carrying each row's Date line when it has a real date.
  for (const m of result.matchAll(/^- \[\d+\] (.+)\n\s+URL: (\S+)(?:\n\s+Date: (\d{4}-\d{2}-\d{2}))?/gm)) {
    pushSource(out, seen, m[1], m[2], m[3] ? Date.parse(m[3]) : null);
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
        // promoted to the read bucket (it is the stronger citation); a dated
        // sighting fills in the date an undated first sighting lacked.
        const existing = [...read, ...searched].find((s) => sourceKey(s.url) === key);
        if (existing && !existing.date && source.date) existing.date = source.date;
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
 * found. At most 3 (owner Dec 31: no long sources list), in the order given (read pages first, then search
 * rows), labelled in the user's language.
 */
export function missingSourcesBlock(answer: string, sources: SearchSource[], lang?: "ar" | "en", now = Date.now()): string {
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
  // Dated sources show their date (old ones marked), so the appended list
  // never lends a "today's news" answer silent backing from a 2023 story.
  const items = unique.slice(0, 3).map((source) => {
    const at = source.date ? Date.parse(source.date) : NaN;
    if (!Number.isFinite(at)) return `- ${markdownSourceLink(source)}`;
    const mark = at > now + NEWS_FUTURE_TOLERANCE_MS
      ? (arabic ? " (تاريخ مستقبلي)" : " (future-dated)")
      : now - at > NEWS_MAX_AGE_DAYS * DAY_MS
        ? (arabic ? " (قديم)" : " (old)")
        : "";
    return `- ${markdownSourceLink(source)} — ${source.date}${mark}`;
  });
  return `\n\n${arabic ? "المصادر:" : "Sources:"}\n${items.join("\n")}`;
}

/** `answer` with the missing sources block appended (unchanged when the
 * answer already cites a returned source). */
export function appendSourcesIfMissing(answer: string, sources: SearchSource[], lang?: "ar" | "en", now = Date.now()): string {
  const block = missingSourcesBlock(answer, sources, lang, now);
  return block ? `${String(answer).trimEnd()}${block}` : answer;
}
