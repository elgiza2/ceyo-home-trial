import { createFileRoute } from "@tanstack/react-router";

/** Dodo Payments webhook. Trust comes only from the Standard Webhooks
 * signature; settlement re-verifies with Dodo before activating. */
export const Route = createFileRoute("/api/public/dodo-webhook")({ server: { handlers: {
  POST: async ({ request }) => {
    const raw = await request.text();
    if (raw.length > 64_000) return new Response("Too large", { status: 413 });
    try {
      const result = await (await import("@/lib/payments/dodo.server")).handleDodoWebhook(raw, request.headers);
      return new Response(result.ok ? "ok" : "invalid", { status: result.status });
    } catch {
      const { opsAlert } = await import("@/lib/observability/alert.server");
      opsAlert("dodo-webhook", "webhook handler crashed");
      return new Response("error", { status: 500 });
    }
  },
} } });
