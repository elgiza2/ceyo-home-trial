import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ar/free-ai-agent — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ar/free-ai-agent")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ar/free-ai-agent") } },
});
