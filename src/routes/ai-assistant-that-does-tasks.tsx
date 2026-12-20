import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ai-assistant-that-does-tasks — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ai-assistant-that-does-tasks")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ai-assistant-that-does-tasks") } },
});
