import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/chatgpt-alternative-for-whole-projects")({
  server: { handlers: { GET: async ({ request }) => {
    const m = await import("@/components/landing/serveLanding.server");
    return m.seoLandingResponse(request, "en", "chatgpt-alternative-for-whole-projects");
  } } },
});
