import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ai-agent-for-small-business — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ai-agent-for-small-business")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ai-agent-for-small-business") } },
});
