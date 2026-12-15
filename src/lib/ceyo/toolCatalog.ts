/** @doc Searchable tool catalogue: tools here are hidden from the model until find_tools activates the best matches. Pure and client-safe. */
export type CatalogEntry = { name: string; category: string; keywords: string[]; description: string };

/**
 * Arabic orthography folding, applied to BOTH query and catalogue so
 * "مذاكرة" finds a keyword stored as "مذاكره", "إعلان" finds "اعلان", and
 * diacritics/tatweel/Arabic-Indic digits never break a match.
 */
export function normalizeCatalogText(s: string): string {
  return String(s ?? "")
    .normalize("NFKC")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .toLowerCase();
}

const words = (s: string) => normalizeCatalogText(s).split(/[^\p{L}\p{N}_]+/u).filter((w) => w.length > 1);

/** Rank entries for a query: exact name > keyword > description word overlap. Runs in well under 1 ms for thousands of entries. */
export function searchCatalog(entries: CatalogEntry[], query: string, limit = 5): CatalogEntry[] {
  const q = words(query);
  if (!q.length) return [];
  const scored = entries.map((e) => {
    const name = normalizeCatalogText(e.name);
    // Empty/1-char keywords matched everything (w.includes("") is always
    // true), so one blank keyword made a tool rank for every query.
    const keys = e.keywords.map((k) => normalizeCatalogText(k).trim()).filter((k) => k.length > 1);
    const desc = new Set(words(e.description));
    let score = 0;
    for (const w of q) {
      if (name === w) score += 10;
      else if (name.includes(w)) score += 4;
      if (keys.some((k) => k === w)) score += 5;
      else if (keys.some((k) => k.includes(w) || w.includes(k))) score += 2;
      if (desc.has(w)) score += 1;
      if (normalizeCatalogText(e.category) === w) score += 2;
    }
    return { e, score };
  });
  const cap = Number.isFinite(limit) ? Math.max(1, Math.min(Math.trunc(limit), 8)) : 5;
  return scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, cap).map((s) => s.e);
}
