import { createFileRoute } from "@tanstack/react-router";

/** Kashier server webhook. Trust comes only from the HMAC signature; the order is settled once. */
export const Route = createFileRoute("/api/public/kashier-webhook")({ server: { handlers: {
  POST: async ({ request }) => {
    const raw = await request.text();
    if (raw.length > 64_000) return new Response("Too large", { status: 413 });
    const { handleKashierWebhook } = await import("@/lib/payments/kashier.server");
    try {
      const result = await handleKashierWebhook(raw, request.headers.get("x-kashier-signature")?.trim() ?? "");
      if (!result.ok && result.status >= 500) {
        const { opsAlert } = await import("@/lib/observability/alert.server");
        opsAlert("kashier-webhook", `settlement failed with HTTP ${result.status}`);
      }
      return new Response(result.ok ? "ok" : "invalid signature", { status: result.status });
    } catch (e) {
      const { opsAlert } = await import("@/lib/observability/alert.server");
      opsAlert("kashier-webhook", e instanceof SyntaxError ? "malformed webhook body" : "webhook handler crashed");
      return new Response("error", { status: e instanceof SyntaxError ? 400 : 500 });
    }
  },
} } });
