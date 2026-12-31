import { describe, expect, it } from "vitest";
import {
  appendSourcesIfMissing, citationNoteForTool, cleanNewsTopic, extractToolSources, filterStaleNews,
  formatReadPage, formatSearchResults, freshDatedCount, hasFreshNews, inferNewsLang,
  isAggregatorOrLandingPage, markdownSourceLink, mergeNewsResults,
  missingSourcesBlock, pickFresherNews, sortFreshFirst, sourceDateMs,
  sourcesFromToolTranscript, SOURCE_CITATION_NOTE,
} from "./searchSources";
import { cleanReplyText } from "./replyClean";

const GOLD = { title: "Gold hits record", url: "https://example.com/gold" };
const BANK = { title: "Central bank statement", url: "https://example.org/statement" };

describe("formatSearchResults", () => {
  it("carries numbered source titles, URLs and snippets into the model context", () => {
    const out = formatSearchResults([
      { ...GOLD, snippet: "Prices rose 2%." },
      { ...BANK, snippet: "" },
    ]);
    expect(out).toContain("- [1] Gold hits record\n  URL: https://example.com/gold\n  Date: unknown (UNDATED");
    expect(out).toContain("  Cite as: [Gold hits record](https://example.com/gold)\n  Prices rose 2%.");
    expect(out).toContain("- [2] Central bank statement\n  URL: https://example.org/statement");
    expect(out).toContain(SOURCE_CITATION_NOTE);
    expect(out).toContain("[source title](URL)");
    expect(out).toContain("المصادر:");
  });

  it("falls back to the host when a title is missing and drops non-http results", () => {
    const out = formatSearchResults([
      { title: "  ", url: "https://www.example.com/page", snippet: "x" },
      { title: "Junk", url: "javascript:alert(1)", snippet: "y" },
      { title: "No link", url: "", snippet: "z" },
      { title: "Credential URL the UI would not render", url: "https://user:pass@example.com/secret", snippet: "w" },
    ]);
    expect(out).toContain("- [1] example.com\n  URL: https://www.example.com/page");
    expect(out).not.toContain("Junk");
    expect(out).not.toContain("No link");
    expect(out).not.toContain("secret");
  });

  it("returns empty when nothing is citable", () => {
    expect(formatSearchResults([])).toBe("");
    expect(formatSearchResults([{ title: "x", url: "not-a-url" }])).toBe("");
  });
});

describe("formatReadPage", () => {
  it("prefixes the page text with its source title and URL", () => {
    const out = formatReadPage("https://example.com/gold", "Gold hits record", "Body text.");
    expect(out).toContain("Source: Gold hits record — https://example.com/gold");
    expect(out).toContain("Cite as: [Gold hits record](https://example.com/gold)");
    expect(out).toContain(SOURCE_CITATION_NOTE);
    expect(out.endsWith("Body text.")).toBe(true);
  });

  it("still carries the URL when the title is unknown", () => {
    expect(formatReadPage("https://example.com/gold", "", "Body.")).toContain("Source: https://example.com/gold");
  });
});

describe("markdownSourceLink", () => {
  it("keeps bracket titles and parenthesised URLs intact as one link", () => {
    expect(markdownSourceLink({ title: "[Update] Mercury (planet)", url: "https://en.wikipedia.org/wiki/Mercury_(planet)" }))
      .toBe("[(Update) Mercury (planet)](https://en.wikipedia.org/wiki/Mercury_%28planet%29)");
  });
});

describe("extractToolSources", () => {
  it("recovers numbered web/news search sources, deduped", () => {
    const result = formatSearchResults([
      { ...GOLD, snippet: "Prices rose." },
      { ...BANK, snippet: "" },
      { title: "Same story", url: "https://www.example.com/gold/?utm_source=feed", snippet: "" },
    ]);
    expect(extractToolSources("news_search", result)).toEqual([GOLD, BANK]);
    expect(extractToolSources("web_search", result)).toEqual([GOLD, BANK]);
  });

  it("recovers the read-page source, not links inside the page body", () => {
    const result = formatReadPage(GOLD.url, GOLD.title, "See [other](https://elsewhere.example/x) for more.");
    expect(extractToolSources("read_url", result)).toEqual([GOLD]);
  });

  it("recovers catalogue JSON rows that carry no citation note of their own", () => {
    expect(extractToolSources("hacker_news", JSON.stringify([
      { title: "Show HN: Thing", points: 10, url: "https://example.com/thing", date: "2026-12-13" },
    ]))).toEqual([{ title: "Show HN: Thing", url: "https://example.com/thing", date: "2026-12-13" }]);
    expect(extractToolSources("wikipedia", JSON.stringify({
      title: "Cairo", extract: "Capital.", url: "https://en.wikipedia.org/wiki/Cairo",
    }))).toEqual([{ title: "Cairo", url: "https://en.wikipedia.org/wiki/Cairo" }]);
    // A provider date field of "today" is an age, so it dates the source.
    expect(extractToolSources("news_feed", JSON.stringify([
      { title: "Headline", link: "https://example.com/story", date: "today" },
    ]))).toEqual([{ title: "Headline", url: "https://example.com/story", date: new Date().toISOString().slice(0, 10) }]);
    expect(extractToolSources("crossref_search", JSON.stringify([
      { title: "A paper", doi: "10.1000/xyz", year: 2026, journal: "J" },
    ]))).toEqual([{ title: "A paper", url: "https://doi.org/10.1000/xyz" }]);
    expect(extractToolSources("pubmed_search", JSON.stringify(["https://pubmed.ncbi.nlm.nih.gov/123/"])))
      .toEqual([{ title: "pubmed.ncbi.nlm.nih.gov", url: "https://pubmed.ncbi.nlm.nih.gov/123/" }]);
    expect(extractToolSources("github_search", JSON.stringify([
      { repo: "owner/project", stars: 5, description: "x", url: "https://github.com/owner/project" },
    ]))).toEqual([{ title: "owner/project", url: "https://github.com/owner/project" }]);
  });

  it("recovers deep_research sources, and inline citations when the list was clipped", () => {
    expect(extractToolSources("deep_research", `Report.\n\nSources:\n- [${GOLD.title}](${GOLD.url})`)).toEqual([GOLD]);
    expect(extractToolSources("deep_research", `Report citing [${GOLD.title}](${GOLD.url}) inline.`)).toEqual([GOLD]);
  });

  it("ignores non-source tools, errors and empty results", () => {
    expect(extractToolSources("run_code", "see https://example.com/gold")).toEqual([]);
    expect(extractToolSources("web_search", "No results for this wording.")).toEqual([]);
    expect(extractToolSources("news_search", "")).toEqual([]);
    expect(extractToolSources("hacker_news", "not json")).toEqual([]);
  });

  it("still parses JSON with the citation note appended (resumed transcript)", () => {
    const result = `${JSON.stringify([{ title: "Headline", link: "https://example.com/story" }])}\n\n${SOURCE_CITATION_NOTE}`;
    expect(extractToolSources("news_feed", result)).toEqual([{ title: "Headline", url: "https://example.com/story" }]);
  });
});

describe("citationNoteForTool", () => {
  it("adds the reminder to catalogue JSON results but not twice", () => {
    const json = JSON.stringify([{ title: "Headline", link: "https://example.com/story" }]);
    expect(citationNoteForTool("news_feed", json)).toBe(SOURCE_CITATION_NOTE);
    expect(citationNoteForTool("web_search", formatSearchResults([{ ...GOLD, snippet: "" }]))).toBe("");
    expect(citationNoteForTool("run_code", json)).toBe("");
    expect(citationNoteForTool("news_feed", "[]")).toBe("");
  });
});

describe("appendSourcesIfMissing", () => {
  it("appends a sources list when the answer links none of the returned sources", () => {
    const out = appendSourcesIfMissing("Gold rose to a record today.", [GOLD, BANK], "en");
    expect(out).toBe(
      "Gold rose to a record today.\n\nSources:\n- [Gold hits record](https://example.com/gold)\n- [Central bank statement](https://example.org/statement)",
    );
  });

  it("labels the list in Arabic for an Arabic answer", () => {
    const out = appendSourcesIfMissing("الذهب وصل لرقم قياسي النهاردة.", [GOLD], "ar");
    expect(out).toContain("\n\nالمصادر:\n- [Gold hits record](https://example.com/gold)");
  });

  it("leaves an answer that already cites a returned source untouched", () => {
    const cited = "Gold rose, per [Gold hits record](https://www.example.com/gold/?utm_source=x).";
    expect(appendSourcesIfMissing(cited, [GOLD, BANK], "en")).toBe(cited);
    const bare = "Gold rose. https://example.org/statement";
    expect(appendSourcesIfMissing(bare, [GOLD, BANK], "en")).toBe(bare);
  });

  it("still appends when the only links are unrelated (e.g. a delivered file)", () => {
    const out = appendSourcesIfMissing("Done: [report.pdf](/home/user/report.pdf). Gold rose.", [GOLD], "en");
    expect(out).toContain("Sources:\n- [Gold hits record](https://example.com/gold)");
  });

  it("caps the appended list at three and dedupes", () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ title: `Story ${i}`, url: `https://example.com/${i}` }));
    const block = missingSourcesBlock("News summary.", [...many, many[0]], "en");
    expect(block.match(/^- \[/gm)).toHaveLength(3);
  });

  it("never invents sources for empty answers, no sources, or nothing-found replies", () => {
    expect(appendSourcesIfMissing("", [GOLD], "en")).toBe("");
    expect(appendSourcesIfMissing("Hello!", [], "en")).toBe("Hello!");
    const none = "I searched but no results were found for that.";
    expect(appendSourcesIfMissing(none, [GOLD], "en")).toBe(none);
    const noneAr = "دورت وملقيتش نتائج عن الموضوع ده.";
    expect(appendSourcesIfMissing(noneAr, [GOLD], "ar")).toBe(noneAr);
  });

  it("survives the reply cleaner (sources list is not theatrical markup)", () => {
    const out = appendSourcesIfMissing("الذهب ارتفع النهاردة.", [GOLD, BANK], "ar");
    expect(cleanReplyText(out)).toBe(out);
  });
});

describe("sourcesFromToolTranscript", () => {
  it("rebuilds read-first sources from a resumed slice checkpoint", () => {
    const messages = [
      { role: "user", content: "latest AI news?" },
      { role: "assistant", content: null, tool_calls: [{ id: "c1", function: { name: "news_search" } }] },
      { role: "tool", tool_call_id: "c1", content: formatSearchResults([{ ...GOLD, snippet: "" }, { ...BANK, snippet: "" }]) },
      { role: "assistant", content: null, tool_calls: [{ id: "c2", function: { name: "read_url" } }] },
      { role: "tool", tool_call_id: "c2", content: formatReadPage(BANK.url, BANK.title, "Body.") },
      { role: "tool", tool_call_id: "unknown", content: formatSearchResults([{ title: "X", url: "https://x.example/a", snippet: "" }]) },
    ];
    const { read, searched } = sourcesFromToolTranscript(messages);
    expect(read).toEqual([BANK]);
    expect(searched).toEqual([GOLD]);
  });
});

describe("news freshness round 2 (undated/relative/future/stale-primary gaps)", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  const day = 86_400_000;

  it("parses relative ages in English and Arabic, incl. Arabic-Indic digits and duals", () => {
    expect(sourceDateMs({ snippet: "Reuters · 3 years ago · Gold rose" }, now)).toBe(now - 3 * 365 * day);
    expect(sourceDateMs({ snippet: "قبل ٣ سنوات ارتفع الذهب" }, now)).toBe(now - 3 * 365 * day);
    expect(sourceDateMs({ snippet: "منذ يومين" }, now)).toBe(now - 2 * day);
    expect(sourceDateMs({ snippet: "5 hours ago" }, now)).toBe(now - 5 * 3_600_000);
    expect(sourceDateMs({ date: "yesterday" }, now)).toBe(now - day);
    expect(sourceDateMs({ date: "امبارح" }, now)).toBe(now - day);
  });

  it("parses epoch, month-year, Arabic month-year, slash and URL-stamped dates", () => {
    expect(sourceDateMs({ date: String(Math.floor(now / 1000)) }, now)).toBe(Math.floor(now / 1000) * 1000);
    expect(sourceDateMs({ snippet: "Published May 2023 by the bank" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(sourceDateMs({ snippet: "نشر في مايو 2023" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(sourceDateMs({ snippet: "بتاريخ 25/04/2023" }, now)).toBe(Date.UTC(2023, 3, 25));
    expect(sourceDateMs({ url: "https://example.com/news/2023/05/01/gold" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(sourceDateMs({ url: "https://example.com/2023-05-01-gold" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(sourceDateMs({ url: "https://example.com/news/2023/02/31/gold" }, now)).toBeNull();
    expect(sourceDateMs({ title: "Gold", url: "https://example.com/gold", snippet: "Prices rose." }, now)).toBeNull();
  });

  it("drops relative-dated stale rows when a fresh row exists, and labels undated rows", () => {
    const rows = [
      { title: "old relative", url: "https://a.example/old", snippet: "3 years ago" },
      { title: "fresh", url: "https://b.example/fresh", snippet: "", date: "2026-12-15" },
      { title: "undated", url: "https://c.example/x", snippet: "no date here" },
    ];
    expect(filterStaleNews(rows, 14, now).map((r) => r.title)).toEqual(["fresh", "undated"]);
    const out = formatSearchResults(filterStaleNews(rows, 14, now), now);
    expect(out).toContain("freshest dated source: 2026-12-15; 1 undated");
    expect(out).toContain("Date: unknown (UNDATED");
    expect(out).toContain("NEVER present an OLD, FUTURE-DATED or UNDATED source");
    expect(out).not.toContain("old relative");
  });

  it("future-dated rows are not fresh, sink in sorting, and are labelled", () => {
    const rows = [
      { title: "future spam", url: "https://a.example/future", snippet: "", date: "2027-06-01" },
      { title: "today", url: "https://b.example/today", snippet: "", date: "2026-12-15" },
    ];
    expect(hasFreshNews([rows[0]], 14, now)).toBe(false);
    expect(sortFreshFirst(rows, now).map((r) => r.title)).toEqual(["today", "future spam"]);
    expect(filterStaleNews(rows, 14, now).map((r) => r.title)).toEqual(["today"]);
    expect(formatSearchResults([rows[0]], now)).toContain("(FUTURE-DATED");
    // Slight clock skew (tomorrow's edition) still counts as fresh.
    expect(hasFreshNews([{ date: new Date(now + 12 * 3_600_000).toISOString() }], 14, now)).toBe(true);
  });

  it("pickFresherNews: fresh fallback beats stale-only or undated primary", () => {
    const stale = [{ title: "old", url: "https://a.example/1", snippet: "", date: "2023-05-01" }];
    const undated = [{ title: "mystery", url: "https://a.example/2", snippet: "" }];
    const fresh = [{ title: "today", url: "https://b.example/1", snippet: "", date: "2026-12-15" }];
    const fresherStale = [{ title: "less old", url: "https://b.example/2", snippet: "", date: "2026-11-01" }];
    expect(pickFresherNews(stale, fresh, 14, now)).toBe(fresh);
    expect(pickFresherNews(undated, fresh, 14, now)).toBe(fresh);
    expect(pickFresherNews(fresh, stale, 14, now)).toBe(fresh);
    expect(pickFresherNews(undated, stale, 14, now)).toBe(undated);
    expect(pickFresherNews(stale, fresherStale, 14, now)).toBe(fresherStale);
    expect(pickFresherNews(stale, [], 14, now)).toBe(stale);
    expect(pickFresherNews([], fresh, 14, now)).toBe(fresh);
  });

  it("extracted sources carry their date into the appended sources list", () => {
    const result = formatSearchResults([
      { title: "Old story", url: "https://a.example/old", snippet: "", date: "2023-05-01" },
      { title: "Fresh story", url: "https://b.example/fresh", snippet: "", date: "2026-12-15" },
      { title: "Undated story", url: "https://c.example/x", snippet: "" },
    ], now);
    const sources = extractToolSources("news_search", result);
    expect(sources).toEqual([
      { title: "Old story", url: "https://a.example/old", date: "2023-05-01" },
      { title: "Fresh story", url: "https://b.example/fresh", date: "2026-12-15" },
      { title: "Undated story", url: "https://c.example/x" },
    ]);
    const block = missingSourcesBlock("Latest news summary.", sources, "en", now);
    expect(block).toContain("- [Old story](https://a.example/old) — 2023-05-01 (old)");
    expect(block).toContain("- [Fresh story](https://b.example/fresh) — 2026-12-15");
    expect(block).toContain("- [Undated story](https://c.example/x)");
    expect(missingSourcesBlock("ملخص الأخبار.", sources, "ar", now)).toContain("2023-05-01 (قديم)");
  });
});

describe("news freshness round 3 (Arabic stale-single + English aggregators)", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  const day = 86_400_000;

  it("cleans filler off news topics in Arabic and English", () => {
    expect(cleanNewsTopic("أحدث أخبار الذكاء الاصطناعي اليوم")).toBe("الذكاء الاصطناعي");
    expect(cleanNewsTopic("آخر أخبار مصر النهاردة")).toBe("مصر");
    expect(cleanNewsTopic("أخبار الذهب")).toBe("الذهب");
    expect(cleanNewsTopic("latest AI news today")).toBe("AI");
    expect(cleanNewsTopic("breaking news on gold")).toBe("gold");
    expect(cleanNewsTopic("news about Egypt")).toBe("Egypt");
    expect(cleanNewsTopic("latest news")).toBe("");
    expect(cleanNewsTopic("أحدث الأخبار")).toBe("");
    expect(cleanNewsTopic("gold")).toBe("gold");
  });

  it("infers Arabic from the topic script even when lang says en", () => {
    expect(inferNewsLang("الذكاء الاصطناعي", "en")).toBe("ar");
    expect(inferNewsLang("gold", "ar")).toBe("ar");
    expect(inferNewsLang("gold", "english")).toBe("en");
    expect(inferNewsLang("gold")).toBe("en");
  });

  it("parses Arabic full dates, Levantine months, dotted and ambiguous-slash dates", () => {
    expect(sourceDateMs({ snippet: "نشر في ١٥ ديسمبر ٢٠٢٦" }, now)).toBe(Date.UTC(2026, 11, 15));
    expect(sourceDateMs({ snippet: "15 كانون الأول 2023" }, now)).toBe(Date.UTC(2023, 11, 15));
    expect(sourceDateMs({ snippet: "بتاريخ 01.05.2023" }, now)).toBe(Date.UTC(2023, 4, 1));
    // Ambiguous day/month, but the year alone proves it old — never undated.
    expect(sourceDateMs({ snippet: "05/06/2023" }, now)).toBe(Date.UTC(2023, 0, 1));
    expect(sourceDateMs({ snippet: "2h ago" }, now)).toBe(now - 2 * 3_600_000);
    expect(sourceDateMs({ snippet: "45m ago" }, now)).toBe(now - 45 * 60_000);
    expect(sourceDateMs({ date: "today" }, now)).toBe(now);
    expect(sourceDateMs({ date: "اليوم" }, now)).toBe(now);
    // "today" inside a snippet is the article's own today, not an age.
    expect(sourceDateMs({ snippet: "Gold hits a record today" }, now)).toBeNull();
    expect(sourceDateMs({ url: "https://example.com/story-slug-2023-05-01" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(sourceDateMs({ url: "https://example.com/archive/2023/05/" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(sourceDateMs({ title: "Microsoft AI launch May 2023", url: "https://example.com/x" }, now)).toBe(Date.UTC(2023, 4, 1));
    expect(day).toBe(86_400_000);
  });

  it("recognises aggregator/landing pages but not dated article links", () => {
    expect(isAggregatorOrLandingPage({ title: "Latest AI News | MSN", url: "https://www.msn.com/en-us/news/technology" })).toBe(true);
    expect(isAggregatorOrLandingPage({ title: "AI - Google News", url: "https://news.google.com/topics/CAAqAI" })).toBe(true);
    expect(isAggregatorOrLandingPage({ title: "Story (BBC)", url: "https://news.google.com/rss/articles/CBMi123" })).toBe(false);
    expect(isAggregatorOrLandingPage({ title: "Gold hits record", url: "https://www.bbc.com/news/articles/c123" })).toBe(false);
    expect(isAggregatorOrLandingPage({ title: "Home", url: "https://example.com/" })).toBe(true);
    expect(isAggregatorOrLandingPage({ title: "آخر الأخبار", url: "https://example.com/news" })).toBe(true);
  });

  it("merge: a lone stale Arabic hit never blocks fresh dated headlines", () => {
    const nimble = [{ title: "Microsoft AI announcement", url: "https://microsoft.com/blog/2023/05/01/ai", snippet: "" }];
    const rss = [
      { title: "خبر ذكاء اصطناعي اليوم (Reuters)", url: "https://news.google.com/rss/articles/abc", snippet: "Reuters", date: "Tue, 15 Dec 2026 08:00:00 GMT" },
      { title: "خبر آخر (BBC)", url: "https://news.google.com/rss/articles/def", snippet: "BBC", date: "Mon, 14 Dec 2026 08:00:00 GMT" },
    ];
    const merged = mergeNewsResults([nimble, rss], 12, 14, now);
    expect(merged.map((r) => r.title)).toEqual(["خبر ذكاء اصطناعي اليوم (Reuters)", "خبر آخر (BBC)"]);
    expect(freshDatedCount(merged, 14, now)).toBe(2);
  });

  it("merge: undated English aggregators drop when fresh dated rows exist", () => {
    const nimble = [
      { title: "Latest AI News | MSN", url: "https://www.msn.com/en-us/news/technology", snippet: "" },
      { title: "AI News - Google News", url: "https://news.google.com/topics/CAAqAI", snippet: "" },
      { title: "One fresh story", url: "https://example.com/fresh", snippet: "", date: "2026-12-15" },
    ];
    const rss = [
      { title: "Dated headline (AP)", url: "https://news.google.com/rss/articles/xyz", snippet: "AP", date: "Tue, 15 Dec 2026 09:00:00 GMT" },
    ];
    const merged = mergeNewsResults([nimble, rss], 12, 14, now);
    expect(merged.map((r) => r.title)).toEqual(["Dated headline (AP)", "One fresh story"]);
  });

  it("merge dedupes the same story, keeping the dated copy", () => {
    const nimble = [{ title: "Gold hits record", url: "https://example.com/gold", snippet: "undated twin" }];
    const rss = [{ title: "Gold hits record (Reuters)", url: "https://news.google.com/rss/articles/g1", snippet: "Reuters", date: "Tue, 15 Dec 2026 09:00:00 GMT" }];
    const merged = mergeNewsResults([nimble, rss], 12, 14, now);
    expect(merged).toHaveLength(1);
    expect(merged[0].date).toContain("15 Dec 2026");
  });

  it("merge keeps old-only results labelled OLD instead of dropping to empty", () => {
    const merged = mergeNewsResults([[{ title: "old", url: "https://a.example/old", snippet: "", date: "2023-05-01" }]], 12, 14, now);
    expect(merged).toHaveLength(1);
    expect(formatSearchResults(merged, now)).toContain("Date: 2023-05-01 (OLD");
    expect(hasFreshNews(merged, 14, now)).toBe(false);
  });
});
