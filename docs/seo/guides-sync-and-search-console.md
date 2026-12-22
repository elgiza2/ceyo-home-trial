# Guides sync, sitemap safety & Search Console — 22 Dec 2026

Red-team audit finding (VERIFIED, then synced 22 Dec 2026 evening): live
`https://ceyo.si/sitemap.xml` held **696 URLs** — **600 guides** (100/day,
2026-12-17..22: best/free seed, then ai-agent-trends / agentic-ai-trends,
then audience variants) + 96 marketing/doc URLs (30 compare, 20 locale,
22 indexable countries + index, 19 doc/legal, `/`, `/pricing`, `/compare`,
`/guides`). This repo's `src/components/guides/pages.json` held only the
100-page seed, so its sitemap computed to 196 URLs and publishing it would
have silently deleted 500 live guide URLs.

**Sync done:** the five live batches were produced by the exact
deterministic algorithm in `scripts/seo-daily.py`, so
`scripts/seo-sync-live-guides.py` reconstructs them with that script's own
`page()` generator (no invented content) and merged them into
`pages.json` (100 → 600). Batch first/last slugs and dates were verified
against the fetched live sitemap; candidate sitemap now computes to
**696 URLs**, identical path set to live, and the drop guard exits 0
(it exits 1 with "500 live URLs would disappear" against the pre-sync
196-URL candidate). `sitemap.test.ts` pins 600 guides / 696 URLs /
100-per-day / batch boundary slugs. Before publishing, re-fetch the live
sitemap and run both `seo-sync-live-guides.py --check-live <live.xml>`
(exact guide order + lastmod) and the drop guard against the candidate —
the sync proof above rests on the 22 Dec fetch, not on a byte-level diff
of a saved live file.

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

## Safe sync procedure (steps 1–2 done 22 Dec 2026; 3–5 still apply)

1. **[browser]** Fetch the live `https://ceyo.si/sitemap.xml` and save it.
   Extract every `/guides/<slug>`; diff against `pages.json` slugs. That
   diff *is* the gap list — record it here with the date before changing
   anything. *(Done 22 Dec: 600 live guides vs 100 in repo; see top.)*
2. Recover the live guide source into this repo so `pages.json` reproduces
   every live slug. *(Done via `scripts/seo-sync-live-guides.py`; re-run
   `--check-live` against a fresh fetch before publishing.)* Do not delete
   live content from code without evidence: a slug leaves only via step 3.
3. Keep/merge/delete pass by search intent (**still pending — generation
   stays frozen until it is done**): one page per intent, merge
   best/free/trends duplicates for the same use case into the strongest
   URL, 301 the rest, and record each dropped path in
   `sitemap-drop-allowlist.txt` with its redirect target.
4. Run the guard: live sitemap vs candidate sitemap must exit 0.
   *(22 Dec: 696 vs 696, exit 0; pre-sync 196 candidate exits 1.)*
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
   matches the guard output (696 at the 22 Dec sync: 600 guides + 96
   marketing/doc; it only changes via a reviewed keep/merge/delete pass).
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
