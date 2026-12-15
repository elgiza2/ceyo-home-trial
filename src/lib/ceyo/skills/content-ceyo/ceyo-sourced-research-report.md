# Sourced research report (Ceyo)

Use when the user wants a report, comparison, market scan, or "research X for me"
and the answer must be trustworthy enough to act on — every important claim
traceable to a source the bot actually opened.

## Ask once, together (only what changes the work)
- The exact question and what decision it feeds.
- Scope limits: country/language, date range, budget or competitors to include.
- Output: short chat answer, PDF report, or both. Default: chat summary + PDF
  when the report is longer than about two screens.
Do not drip-feed questions; if the user said "just do it", pick sensible
defaults and state them in one line.

## Steps
1. `update_plan` with 3–5 deliverable steps for anything beyond a quick lookup.
2. Search broadly first: `web_search` with several differently-worded queries
   (the user's language plus English when the topic is technical), and
   `news_search` when recency matters. Use `deep_research` via `find_tools`
   for a thorough multi-source pass, and `arxiv_search` / `crossref_search` /
   `pubmed_search` for academic or medical claims.
3. Open the best sources with `read_url`; a search snippet is not evidence.
   Prefer primary sources (official docs, filings, the organisation itself,
   the paper) over blogs repeating them.
4. Cross-check every number that matters (price, date, statistic) in at least
   two independent sources. When sources disagree, report the disagreement and
   which source is stronger — never silently pick the convenient one.
5. Keep a source list as you go: title, publisher, date, URL, and the one claim
   each source supports.
6. Write the report: answer first (the decision-relevant conclusion in 2–4
   lines), then evidence grouped by theme, then risks/unknowns, then sources.
   Mark anything you could not verify as "unverified" instead of smoothing it.
7. Deliver: chat summary always; `generate_pdf` for the full report when asked
   or when it is long, and `save_file` the markdown so the user keeps it.

## Quality rules
- Never invent a citation, quote, statistic, or URL. If a page would not load,
  say so and find another source.
- Separate facts (sourced), estimates (labelled, with the basis), and opinion
  (yours, labelled as recommendation).
- Prices, availability, and "current" claims need a same-day source; give the
  date you checked.
- Write in the user's language and dialect; keep technical terms they use.
