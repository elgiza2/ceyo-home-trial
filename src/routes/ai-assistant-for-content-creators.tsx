import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ai-assistant-for-content-creators — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ai-assistant-for-content-creators")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ai-assistant-for-content-creators") } },
});
