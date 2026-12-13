/** @doc Formats web search / news / read-page results as citable sources for the model. */

/** Reminder appended to search/read results so sources survive into the reply. */
export const SOURCE_CITATION_NOTE =
  "Cite your sources in the reply: link every fact you take from the sources above inline as a Markdown link [source title](URL) using the exact title and URL given, and end with a short sources list (\"Sources:\" / \"المصادر:\", in the user's language) of the sources you actually used. Never invent a title or URL, and never present searched facts without their source link.";

/**
 * Search/news results as numbered sources for the model: title and URL are
 * always carried (title falls back to the host), so the reply can cite
 * [title](URL) — the chat UI renders those as source capsules.
 */
export function formatSearchResults(results: Array<{ title?: string; url?: string; snippet?: string }>): string {
  const usable = results.filter((x) => /^https?:\/\//i.test(String(x.url ?? "").trim()));
  if (!usable.length) return "";
  const lines = usable.map((x, i) => {
    const url = String(x.url).trim();
    let host = url;
    try { host = new URL(url).hostname.replace(/^www\./, ""); } catch { /* keep raw url */ }
    const title = String(x.title ?? "").replace(/\s+/g, " ").trim() || host;
    const snippet = String(x.snippet ?? "").replace(/\s+/g, " ").trim();
    return `- [${i + 1}] ${title}\n  URL: ${url}${snippet ? `\n  ${snippet}` : ""}`;
  });
  return `${lines.join("\n")}\n\n${SOURCE_CITATION_NOTE}`;
}

/** A read page with its source header, so facts from it can be cited. */
export function formatReadPage(url: string, title: string, text: string): string {
  const cleanTitle = title.replace(/\s+/g, " ").trim();
  return `Source: ${cleanTitle ? `${cleanTitle} — ` : ""}${url}\n${SOURCE_CITATION_NOTE}\n\n${text}`;
}
