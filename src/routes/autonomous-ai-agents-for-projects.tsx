import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/autonomous-ai-agents-for-projects")({
  server: { handlers: { GET: async ({ request }) => {
    const m = await import("@/components/landing/serveLanding.server");
    return m.seoLandingResponse(request, "en", "autonomous-ai-agents-for-projects");
  } } },
});
