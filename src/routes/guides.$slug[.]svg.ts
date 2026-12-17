import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/guides/$slug.svg")({
  server: { handlers: { GET: async ({ request, params }) => (await import("@/components/guides/buildGuide")).guideImageResponse(request, params.slug) } },
});
