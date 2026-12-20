import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ar/ai-agent-team — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ar/ai-agent-team")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ar/ai-agent-team") } },
});
