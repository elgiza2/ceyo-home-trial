import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ai-assistant-for-freelancers — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ai-assistant-for-freelancers")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ai-assistant-for-freelancers") } },
});
