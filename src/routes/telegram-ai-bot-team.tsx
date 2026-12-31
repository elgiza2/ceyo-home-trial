import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/telegram-ai-bot-team")({
  server: { handlers: { GET: async ({ request }) => {
    const m = await import("@/components/landing/serveLanding.server");
    return m.seoLandingResponse(request, "en", "telegram-ai-bot-team");
  } } },
});
