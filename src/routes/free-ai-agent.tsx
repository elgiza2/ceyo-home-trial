import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /free-ai-agent — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/free-ai-agent")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("free-ai-agent") } },
});
