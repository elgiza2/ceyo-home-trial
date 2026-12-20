import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ar/ai-agent-for-agencies — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ar/ai-agent-for-agencies")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ar/ai-agent-for-agencies") } },
});
