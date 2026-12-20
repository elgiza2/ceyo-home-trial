import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /ceyo-vs-chatgpt — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/ceyo-vs-chatgpt")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("ceyo-vs-chatgpt") } },
});
