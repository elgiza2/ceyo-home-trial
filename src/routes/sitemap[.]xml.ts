import { createFileRoute } from "@tanstack/react-router";
import { marketingPaths } from "@/components/landing/localePages";
import guidePages from "@/components/guides/pages.json";
import { canonicalOrigin, requestHostOrigin, SEO_PAGE_LANGS, SEO_PAGE_SLUGS } from "@/config/domains";

/** Company and legal pages, also public and crawlable. */
const DOC_PATHS = ["/about", "/research", "/advisors", "/news", "/contact", "/terms", "/privacy", "/subscription-terms", "/refund", "/cookies", "/security",
  "/docs", "/docs/get-started", "/docs/bots", "/docs/chat-and-collaboration", "/docs/computer-and-apps",
  "/docs/skills-routines-and-automations", "/docs/mobile", "/docs/shared-bots", "/docs/teams-and-enterprises"];

const priorityOf = (p: string) => (p === "/" ? "1.0" : p === "/pricing" || /^\/[a-z]{2}$/.test(p) ? "0.9" : p === "/guides" || p === "/compare" ? "0.8" : DOC_PATHS.includes(p) ? "0.3" : "0.7");
const GUIDE_DATE = new Map(guidePages.map((g) => [`/guides/${g.slug}`, g.date]));
const LATEST_GUIDE = guidePages.reduce((m, g) => (g.date > m ? g.date : m), "");

/** Sitemap body for a canonical base origin. Page URLs only — no image
 *  entries and no .svg assets (the generated guide posters are not pages
 *  and do not belong in the sitemap), and no thin country pages
 *  (marketingPaths already lists real markets only). */
/** 20 SEO topic pages x 10 languages: English at /<slug> (no /en prefix,
 *  which would duplicate it), the other nine at /<lang>/<slug>. */
const SEO_PATHS = SEO_PAGE_SLUGS.flatMap((slug) => [`/${slug}`, ...SEO_PAGE_LANGS.map((lang) => `/${lang}/${slug}`)]);

export function buildSitemapXml(base: string): string {
  const paths = [...new Set([...marketingPaths(), ...DOC_PATHS, ...SEO_PATHS])].filter((p) => !/\.(svg|png|jpe?g|webp|gif|ico)$/i.test(p));
  const body = paths.map((p) => `<url><loc>${base}${p}</loc>${(GUIDE_DATE.get(p) || (p === "/guides" ? LATEST_GUIDE : "")) ? `<lastmod>${GUIDE_DATE.get(p) || LATEST_GUIDE}</lastmod>` : ""}<changefreq>${DOC_PATHS.includes(p) ? "monthly" : "weekly"}</changefreq><priority>${priorityOf(p)}</priority></url>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${body}</urlset>`;
}

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: ({ request }) => {
    const { host, origin } = requestHostOrigin(request);
    const base = canonicalOrigin(host, origin);
    return new Response(buildSitemapXml(base), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  } } },
});
