import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/guides/$slug")({
  server: { handlers: { GET: async ({ request, params }) => (await import("@/components/guides/buildGuide")).guideResponse(request, params.slug) } },
});
