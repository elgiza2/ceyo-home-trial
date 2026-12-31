import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/browser-ai-agent")({
  server: { handlers: { GET: async ({ request }) => {
    const m = await import("@/components/landing/serveLanding.server");
    return m.seoLandingResponse(request, "en", "browser-ai-agent");
  } } },
});
