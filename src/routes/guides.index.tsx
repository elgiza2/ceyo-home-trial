import { createFileRoute } from "@tanstack/react-router";
export const Route = createFileRoute("/guides/")({
  server: { handlers: { GET: async ({ request }) => (await import("@/components/guides/buildGuide")).guideResponse(request) } },
});
