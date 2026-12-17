import { createFileRoute } from "@tanstack/react-router";
/** Telegram Mini App payments — telegram.ceyo.si only (host-gated in handler). */
export const Route = createFileRoute("/api/telegram/payments")({ server: { handlers: {
  POST: async ({ request }) => {
    const { handleTelegramPayments } = await import("@/lib/channels/telegramPayments.server");
    return handleTelegramPayments(request);
  },
} } });
