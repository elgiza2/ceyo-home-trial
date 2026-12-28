import { createFileRoute } from "@tanstack/react-router";

/** Kashier server webhook. Trust comes only from the HMAC signature; the order is settled once. */
export const Route = createFileRoute("/api/public/kashier-webhook")({ server: { handlers: {
  POST: async ({ request }) => {
    const raw = await request.text();
    if (raw.length > 64_000) return new Response("Too large", { status: 413 });
    // Voice Control orders (ceyo_vc_*) settle in their own handler even if
    // an account-level Kashier webhook override routes everything here;
    // otherwise they would be silently ignored (unknown in payment_orders).
    let voiceControlOrder = false;
    try {
      const peek = JSON.parse(raw) as { data?: { merchantOrderId?: unknown } };
      voiceControlOrder = String(peek.data?.merchantOrderId ?? "").startsWith("ceyo_vc_");
    } catch { /* malformed body: main handler path reports it */ }
    const signature = request.headers.get("x-kashier-signature")?.trim() ?? "";
    try {
      const result = voiceControlOrder
        ? await (await import("@/lib/voiceControl/webhook.server")).handleVoiceControlKashierWebhook(raw, signature)
        : await (await import("@/lib/payments/kashier.server")).handleKashierWebhook(raw, signature);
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
