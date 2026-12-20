import { createFileRoute } from "@tanstack/react-router";
import { marketingPaths } from "@/components/landing/localePages";
import guidePages from "@/components/guides/pages.json";
import { canonicalOrigin, requestHostOrigin } from "@/config/domains";

/** Company and legal pages, also public and crawlable. */
const DOC_PATHS = ["/about", "/research", "/advisors", "/news", "/contact", "/terms", "/privacy", "/subscription-terms", "/cookies", "/security"];

/** SEO landing pages served by explicit file routes (src/lib/seo). */
const SEO_PATHS = ["/ai-agent-team", "/ai-assistant-that-does-tasks", "/free-ai-agent", "/ai-agent-for-small-business", "/ai-assistant-for-freelancers", "/voice-ai-assistant", "/templates", "/ar/ai-agent-team", "/ar/free-ai-agent", "/ar/ai-agent-for-small-business", "/ai-agent-for-agencies", "/ai-assistant-for-content-creators", "/ai-agent-for-ecommerce", "/ai-agent-for-marketing", "/ceyo-vs-chatgpt", "/ai-team-for-solopreneurs", "/ar/ai-agent-for-agencies", "/ar/ai-assistant-for-content-creators", "/ar/ai-agent-for-ecommerce"];
const priorityOf = (p: string) => (p === "/" ? "1.0" : p === "/pricing" || /^\/[a-z]{2}$/.test(p) ? "0.9" : p === "/guides" || p === "/compare" ? "0.8" : DOC_PATHS.includes(p) ? "0.3" : "0.7");
const GUIDE_DATE = new Map(guidePages.map((g) => [`/guides/${g.slug}`, g.date]));
const LATEST_GUIDE = guidePages.reduce((m, g) => (g.date > m ? g.date : m), "");

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: ({ request }) => {
    const { host, origin } = requestHostOrigin(request);
    const base = canonicalOrigin(host, origin);
    const paths = [...new Set([...marketingPaths(), ...SEO_PATHS, ...DOC_PATHS])];
    const img = (p: string) => p.startsWith("/guides/") ? `<image:image><image:loc>${base}${p}.svg</image:loc></image:image>` : "";
    const body = paths.map((p) => `<url><loc>${base}${p}</loc>${img(p)}${(GUIDE_DATE.get(p) || (p === "/guides" ? LATEST_GUIDE : "")) ? `<lastmod>${GUIDE_DATE.get(p) || LATEST_GUIDE}</lastmod>` : ""}<changefreq>${DOC_PATHS.includes(p) ? "monthly" : "weekly"}</changefreq><priority>${priorityOf(p)}</priority></url>`).join("");
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${body}</urlset>`, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
  } } },
});
