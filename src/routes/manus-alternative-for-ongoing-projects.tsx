import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/manus-alternative-for-ongoing-projects")({
  server: { handlers: { GET: async ({ request }) => {
    const m = await import("@/components/landing/serveLanding.server");
    return m.seoLandingResponse(request, "en", "manus-alternative-for-ongoing-projects");
  } } },
});
