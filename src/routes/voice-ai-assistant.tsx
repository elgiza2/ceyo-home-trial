import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /voice-ai-assistant — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/voice-ai-assistant")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("voice-ai-assistant") } },
});
