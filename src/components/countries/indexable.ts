/** Country pages search engines may index: the real markets only.
 *
 *  195 generated /countries/<slug> pages exist, but most are thin,
 *  near-duplicate localisations for places Ceyo does not actually sell
 *  into. Listing all of them in the sitemap (and linking all of them from
 *  every footer) dilutes crawl budget and risks a scaled-content quality
 *  signal, so only these markets — the same curated set the landing pages
 *  target (see COUNTRIES in landing/localePages.ts) — stay indexable.
 *  Every other country page still serves normally for visitors, but is
 *  kept out of the sitemap and sent with noindex (see serveCountry and
 *  pageHead). To promote a market, add its code here; that is the only
 *  change needed. */
export const INDEXABLE_COUNTRY_CODES = [
  "eg", "sa", "ae", "kw", "qa", "bh", "om", "jo", "lb", "iq",
  "ma", "dz", "tn", "ly",
  "us", "gb", "ca", "au", "de", "fr", "tr", "in",
] as const;

const INDEXABLE = new Set<string>(INDEXABLE_COUNTRY_CODES);

export const isIndexableCountry = (code: string): boolean =>
  INDEXABLE.has(code.toLowerCase());
