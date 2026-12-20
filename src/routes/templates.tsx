import { createFileRoute } from "@tanstack/react-router";
// Clean-URL SEO page: /templates — see src/lib/seo/seoPages.server.ts
export const Route = createFileRoute("/templates")({
  server: { handlers: { GET: async () => (await import("@/lib/seo/seoPages.server")).seoPageResponse("templates") } },
});
