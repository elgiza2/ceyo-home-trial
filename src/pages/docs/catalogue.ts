/** Real docs catalogue — slugs MUST match DocsPage, the sitemap and the
 *  markdown files in src/content/docs. The previous catalogue listed
 *  API-doc slugs (quick-start, authentication, …) that exist nowhere, so
 *  hostRouting 404'd every real /docs/<slug> in the sitemap (Dec 28). */
import overviewMd from "@/content/docs/overview.md?raw";
import getStartedMd from "@/content/docs/get-started.md?raw";
import botsMd from "@/content/docs/bots.md?raw";
import chatMd from "@/content/docs/chat-and-collaboration.md?raw";
import computerMd from "@/content/docs/computer-and-apps.md?raw";
import skillsMd from "@/content/docs/skills-routines-and-automations.md?raw";
import mobileMd from "@/content/docs/mobile.md?raw";
import sharedMd from "@/content/docs/shared-bots.md?raw";
import teamsMd from "@/content/docs/teams-and-enterprises.md?raw";

export const DOC_CATALOGUE = [
  { slug: "overview", label: "Overview", source: overviewMd },
  { slug: "get-started", label: "Get started", source: getStartedMd },
  { slug: "bots", label: "Bots", source: botsMd },
  { slug: "chat-and-collaboration", label: "Chat", source: chatMd },
  { slug: "computer-and-apps", label: "Computer & apps", source: computerMd },
  { slug: "skills-routines-and-automations", label: "Skills & routines", source: skillsMd },
  { slug: "mobile", label: "Mobile", source: mobileMd },
  { slug: "shared-bots", label: "Shared bots", source: sharedMd },
  { slug: "teams-and-enterprises", label: "Teams", source: teamsMd },
] as const;

export type DocEntry = { slug: string; label: string; title: string; description: string; source: string };
export const DOCS: DocEntry[] = DOC_CATALOGUE.map((doc) => ({
  slug: doc.slug,
  label: doc.label,
  title: `${doc.label} — Ceyo Docs`,
  description: `${doc.label} documentation for Ceyo.`,
  source: doc.source,
}));
export function docPath(slug: string) { return slug === "overview" ? "/docs" : "/docs/" + slug; }
export function findDoc(slug: string | undefined) { return DOCS.find((doc) => doc.slug === (slug ?? "overview")); }
