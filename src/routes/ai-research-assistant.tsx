import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/ai-research-assistant")({
  server: { handlers: { GET: async ({ request }) => {
    const m = await import("@/components/landing/serveLanding.server");
    return m.seoLandingResponse(request, "en", "ai-research-assistant");
  } } },
});
