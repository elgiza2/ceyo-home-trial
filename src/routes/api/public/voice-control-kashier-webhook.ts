import { createFileRoute } from "@tanstack/react-router";

/**
 * Kashier server webhook for Voice Control orders. Trust comes only from
 * the HMAC signature; the entitlement is granted exactly once per order.
 * Kashier must be configured to POST here (the per-order serverWebhook URL
 * already points at this route; see APPLY.md).
 */
export const Route = createFileRoute("/api/public/voice-control-kashier-webhook")({ server: { handlers: {
  POST: async ({ request }) => {
    const raw = await request.text();
    if (raw.length > 64_000) return new Response("Too large", { status: 413 });
    const { handleVoiceControlKashierWebhook } = await import("@/lib/voiceControl/webhook.server");
    try {
      const result = await handleVoiceControlKashierWebhook(raw, request.headers.get("x-kashier-signature")?.trim() ?? "");
      if (!result.ok && result.status >= 500) {
        const { opsAlert } = await import("@/lib/observability/alert.server");
        opsAlert("voice-control-kashier-webhook", `settlement failed with HTTP ${result.status}`);
      }
      return new Response(result.ok ? "ok" : "invalid signature", { status: result.status });
    } catch (e) {
      const { opsAlert } = await import("@/lib/observability/alert.server");
      opsAlert("voice-control-kashier-webhook", e instanceof SyntaxError ? "malformed webhook body" : "webhook handler crashed");
      return new Response("error", { status: e instanceof SyntaxError ? 400 : 500 });
    }
  },
} } });
