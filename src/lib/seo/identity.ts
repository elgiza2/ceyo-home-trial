/**
 * One entity identity for every public surface (SEO P0, Dec 25, 2026).
 * The same Organization/WebSite nodes index.html already ships, reused by
 * the server-rendered landing, guides, compare and country pages so search
 * and AI engines see a single Ceyo entity on ceyo.si — not a different
 * publisher per template. sameAs lists only official profiles already
 * linked from the site's own contact page / index.html.
 */
export const CEYO_ORIGIN = "https://ceyo.si";

export const CEYO_SAME_AS = [
  "https://x.com/ceyo_ai",
  "https://www.producthunt.com/products/ceyo-2",
  "https://t.me/Ceyoai",
  "https://www.reddit.com/user/ceyoai/",
] as const;

export function organizationSchema(origin: string = CEYO_ORIGIN) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Ceyo",
    alternateName: ["Ceyo AI", "ceyo.si"],
    slogan: "Personal AI agents that do whole projects",
    url: `${origin}/`,
    logo: `${origin}/app-icon-512.png`,
    sameAs: [...CEYO_SAME_AS],
    founder: {
      "@type": "Person",
      name: "Hamza Hassan Elgzairy",
      url: "https://www.linkedin.com/in/hamzame",
    },
    description:
      "Ceyo is a team of personal AI bots that work on whole projects in a cloud workspace — research, code, files, web browsing and voice in the app. Free to start, no card.",
  };
}

export function websiteSchema(origin: string = CEYO_ORIGIN) {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    name: "Ceyo",
    alternateName: "Ceyo AI",
    url: `${origin}/`,
    publisher: { "@id": `${origin}/#organization` },
    inLanguage: ["en", "ar", "es", "fr", "de", "pt", "ru", "tr", "hi", "zh"],
  };
}

/** Publisher node for Article/Collection templates (guides). */
export function publisherSchema(origin: string = CEYO_ORIGIN) {
  return {
    "@type": "Organization",
    "@id": `${origin}/#organization`,
    name: "Ceyo",
    url: `${origin}/`,
    logo: { "@type": "ImageObject", url: `${origin}/app-icon-512.png` },
    sameAs: [...CEYO_SAME_AS],
  };
}
