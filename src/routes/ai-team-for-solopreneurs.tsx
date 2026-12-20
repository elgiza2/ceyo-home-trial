import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ai-team-for-solopreneurs — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ai-team-for-solopreneurs")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ai-team-for-solopreneurs") } },
});
