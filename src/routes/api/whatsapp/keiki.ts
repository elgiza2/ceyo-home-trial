import { createFileRoute } from "@tanstack/react-router";

/** Keiki external-harness dispatch for WhatsApp: set the Ceyo agent's
 *  harness to external/push with dispatchUrl https://app.ceyo.si/api/whatsapp/keiki */
export const Route = createFileRoute("/api/whatsapp/keiki")({ server: { handlers: {
  POST: async ({ request }) => {
    const { handleKeikiWebhook } = await import("@/lib/channels/whatsapp.server");
    return handleKeikiWebhook(request);
  },
} } });
