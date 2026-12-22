# Guides sync, sitemap safety & Search Console — 22 Dec 2026

Red-team audit finding (VERIFIED): live ceyo.si serves **300+** programmatic
guides (best/free/trends/agentic/audience patterns, updated to 22 Dec), while
this repo's `src/components/guides/pages.json` holds **100**. The local
sitemap computes to ~196 URLs; the live sitemap is far larger. Publishing the
local build as-is would silently delete hundreds of live URLs from the
sitemap. Exact live slug list is **not** in this repo — that gap is the
blocker, and nobody should guess it.

## What is frozen / guarded now

- **Generation frozen.** `.github/workflows/seo-daily.yml` no longer runs on
  a schedule (manual dispatch only), and `scripts/seo-daily.py` refuses to
  add pages unless `SEO_GUIDES_GENERATE=1` is set deliberately. Rationale:
  hundreds of near-identical templated guides (useCase × intent × audience)
  are a scaled-thin-content / cannibalisation risk; more pages is not the
  fix. Unfreeze only after the sync + keep/merge/delete pass below.
- **Sitemap drop guard.** `scripts/seo-sitemap-guard.mjs <live> <candidate>`
  fails (exit 1) if any live URL would disappear from the candidate sitemap
  without a reviewed entry in `docs/seo/sitemap-drop-allowlist.txt`
  (path + redirect target or noindex decision). Run it before **every**
  publish that touches guides/sitemap, with the real live sitemap and the
  candidate build's `/sitemap.xml`.
- **Thin countries stay out.** Only the 22 real markets in
  `src/components/countries/indexable.ts` are indexable and in the sitemap;
  the other ~173 country pages serve with `noindex,follow` and no hreflang
  alternates (`pageHead` in `src/components/countries/shared.ts`). Do not
  promote a market without real localised content.
- **Assets are not pages.** Guide poster `.svg` URLs are filtered out of the
  sitemap (`src/routes/sitemap[.]xml.ts`, covered by `sitemap.test.ts`).

## Safe sync procedure (do in order, browser/dashboard steps marked)

1. **[browser]** Fetch the live `https://ceyo.si/sitemap.xml` and save it.
   Extract every `/guides/<slug>`; diff against `pages.json` slugs. That
   diff *is* the gap list — record it here with the date before changing
   anything.
2. Recover the live guide source (the deployment that produced the extra
   200+ pages) into this repo so `pages.json` (or its successor) reproduces
   every live slug. Do not delete live content from code without evidence:
   a slug leaves only via step 3.
3. Keep/merge/delete pass by search intent: one page per intent, merge
   best/free/trends duplicates for the same use case into the strongest
   URL, 301 the rest, and record each dropped path in
   `sitemap-drop-allowlist.txt` with its redirect target.
4. Run the guard: live sitemap vs candidate sitemap must exit 0.
5. Publish, then re-fetch live sitemap and re-run the guard (live vs live
   must be a no-op) before announcing anything.

## Stale indexed snippets (tokens / 3-day trial / lovable.app)

Live pages fetched 22 Dec are clean; old snippets persist until recrawl.
Code side is now clean in every language: raw country data was scrubbed by
`scripts/clean-country-copy.py` (cancelled 3-day trial + token wording,
including de/el/nl/sv variants), the serve-time sanitizer
(`cleanCountryData`/`STALE_PRICING` in `countries/shared.ts`) remains as a
safety net, canonicals always point at `https://ceyo.si`
(`canonicalOrigin`), and web/Lovable/Vercel duplicates send `noindex`
(`robotsTagFor` in `src/config/domains.ts`, tested in `domains.test.ts`).

**[browser — Search Console, after the next publish]**

1. Sitemaps → resubmit `https://ceyo.si/sitemap.xml`; confirm the URL count
   matches the guard output, not the old inflated count.
2. URL Inspection on a few previously stale compare/country URLs → Request
   indexing; check the rendered canonical is ceyo.si and no token/trial
   text appears in the fetched HTML.
3. Pages report → watch "Alternate page with proper canonical tag" and
   "Excluded by 'noindex'" for the 173 thin countries and any
   lovable.app/vercel.app duplicates; they should trend to excluded, not
   indexed.
4. Removals tool only for lovable.app URLs that still show old prices —
   canonical + noindex is the durable fix; removals are temporary.
5. Re-check snippets weekly until token/3-day wording is gone from results;
   do not claim cleanup until Search Console shows it.
