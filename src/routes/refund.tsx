import { createFileRoute } from "@tanstack/react-router";

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Refund &amp; Cancellation — Ceyo</title>
<meta name="description" content="Ceyo refund and cancellation policy: cancel anytime, refund request window, and how refunds are handled." />
<link rel="canonical" href="https://ceyo.si/refund" /></head>
<body style="font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.6">
<h1>Refund &amp; Cancellation</h1>
<p>Cancel anytime — you keep access until the end of the current billing period, and no further renewal is charged after cancellation.</p>
<h2>Refund policy</h2>
<p>Refund request window: 14 days from purchase for unused plans. Subscriptions are otherwise non-refundable except where required by law, or in the case of a duplicate charge or a technical failure that prevented use of the service.</p>
<p>To request a refund, contact us from the account that made the purchase and include the purchase date and payment reference so we can locate the transaction. Approved refunds are returned to the original payment method.</p>
<h2>Cancelling</h2>
<p>Cancelling stops future renewals only; it does not automatically refund the current period. See the <a href="/subscription-terms">Subscription Terms</a> for the full terms, and <a href="/pricing">Pricing</a> for current plans.</p>
<p><a href="/">Back to Ceyo</a></p>
</body></html>`;

export const Route = createFileRoute("/refund")({
  server: {
    handlers: {
      GET: async () =>
        new Response(html, {
          headers: { "content-type": "text/html; charset=utf-8" },
        }),
    },
  },
});
