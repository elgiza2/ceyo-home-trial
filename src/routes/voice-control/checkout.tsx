import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/legacyClient";
import { classifyCardOutcome, kashierCardPayload } from "@/lib/payments/kashierCard";

/**
 * /voice-control/checkout?order=<id> — web card page for Voice Control.
 * The Android app never collects card data; it opens this page instead.
 * Order parameters (amount/hash/endpoint) are fetched from the server with
 * the signed-in web session (GET /api/native/voice-control/checkout), the
 * card goes straight to Kashier's Direct API via kashierCardPayload, and
 * activation happens only through the signed Kashier webhook — this page
 * never grants anything. Card details are never stored or logged.
 * 3DS: classifyCardOutcome only returns redirect URLs on kashier.io.
 */
export const Route = createFileRoute("/voice-control/checkout")({
  validateSearch: (search: Record<string, unknown>) => ({
    order: typeof search.order === "string" ? search.order : "",
    done: search.done === "1" || search.done === 1 ? "1" : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Voice Control checkout — Ceyo" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VoiceControlCheckout,
});

type OrderParams = {
  orderId: string;
  merchantId: string;
  amount: number;
  currency: string;
  hash: string;
  endpoint: string;
  redirect: string;
  webhookUrl: string;
  plan: string;
  usd: number;
};

type Phase = "loading" | "signin" | "wrong_account" | "ready" | "paying" | "confirming" | "active" | "error";

async function bearer(): Promise<{ token: string; userId: string; email: string } | null> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token || "";
  const userId = data.session?.user?.id || "";
  const email = data.session?.user?.email || "";
  return token && userId ? { token, userId, email } : null;
}

function VoiceControlCheckout() {
  const { order: orderId, done } = Route.useSearch();
  const [phase, setPhase] = useState<Phase>("loading");
  const [params, setParams] = useState<OrderParams | null>(null);
  const [message, setMessage] = useState("");
  const [currentEmail, setCurrentEmail] = useState("");
  const [ownerEmailMasked, setOwnerEmailMasked] = useState("");
  const [card, setCard] = useState({ number: "", name: "", exp: "", cvv: "" });
  const polling = useRef(false);

  async function pollEntitlement() {
    if (polling.current) return;
    polling.current = true;
    try {
      for (let i = 0; i < 20; i++) {
        const auth = await bearer();
        if (!auth) break;
        const res = await fetch("/api/native/voice-control/entitlement", {
          headers: { Authorization: `Bearer ${auth.token}` },
        }).catch(() => null);
        const json = (await res?.json().catch(() => null)) as { status?: string } | null;
        if (json?.status === "active") {
          setPhase("active");
          return;
        }
        await new Promise((r) => setTimeout(r, 3000));
      }
      setPhase("confirming");
      setMessage("Payment received by the bank is still being confirmed. Open the app in a minute — your plan activates automatically once Kashier confirms. Do not pay again.");
    } finally {
      polling.current = false;
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const auth = await bearer();
      if (!auth) {
        if (!cancelled) setPhase("signin");
        return;
      }
      if (done) {
        // Returned from Kashier 3DS: activation is the webhook's job; poll.
        if (!cancelled) {
          setPhase("confirming");
          void pollEntitlement();
        }
        return;
      }
      if (!orderId) {
        if (!cancelled) {
          setPhase("error");
          setMessage("This checkout link is missing its order. Start again from the app.");
        }
        return;
      }
      if (!cancelled) setCurrentEmail(auth.email);
      const res = await fetch(`/api/native/voice-control/checkout?order=${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Bearer ${auth.token}` },
      }).catch(() => null);
      const json = (await res?.json().catch(() => null)) as
        (OrderParams & { error?: { code?: string; message?: string; ownerEmailMasked?: string } }) | null;
      if (cancelled) return;
      if (!res?.ok || !json || json.error) {
        if (json?.error?.code === "order_wrong_account") {
          setOwnerEmailMasked(json.error.ownerEmailMasked || "");
          setPhase("wrong_account");
          return;
        }
        setPhase("error");
        setMessage(json?.error?.message || "This order was not found. Start again from the app.");
        return;
      }
      setParams(json);
      setPhase("ready");
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, done]);

  async function pay() {
    if (!params || phase === "paying") return;
    const auth = await bearer();
    if (!auth) {
      setPhase("signin");
      return;
    }
    setPhase("paying");
    setMessage("");
    try {
      const payload = kashierCardPayload(
        params,
        { number: card.number.replace(/\s+/g, ""), name: card.name, exp: card.exp, cvv: card.cvv },
        auth.userId,
        `Ceyo Voice Control ${params.plan}`,
      );
      const res = await fetch(params.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Kashier-Hash": params.hash },
        body: JSON.stringify(payload),
      });
      const outcome = classifyCardOutcome(await res.json().catch(() => ({})));
      if (outcome.kind === "redirect") {
        // classifyCardOutcome only returns https://*.kashier.io/ URLs.
        window.location.href = outcome.url;
        return;
      }
      if (outcome.kind === "waiting") {
        setPhase("confirming");
        void pollEntitlement();
        return;
      }
      if (outcome.kind === "declined") {
        setPhase("ready");
        setMessage(outcome.message);
        return;
      }
      // Unknown: the charge may have landed. Never offer a blind retry on
      // this order (double charge) — poll for activation instead.
      setPhase("confirming");
      setMessage("We could not confirm the result yet. Do not pay again — checking your plan status…");
      void pollEntitlement();
    } catch {
      setPhase("confirming");
      setMessage("The payment request did not complete cleanly. Do not pay again — checking your plan status…");
      void pollEntitlement();
    } finally {
      setCard((c) => ({ ...c, number: "", cvv: "" }));
    }
  }

  const inputCls =
    "w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none";
  const labelCls = "mt-4 block text-xs font-medium uppercase tracking-wider text-muted-foreground";

  return (
    <main className="mx-auto min-h-dvh max-w-md bg-background px-6 py-16 text-foreground">
      <h1 className="text-2xl font-semibold">Ceyo Voice Control</h1>
      {params && phase !== "active" ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {params.plan === "pro" ? "Pro" : "Voice"} plan — ${params.usd}/month, charged as{" "}
          {params.amount} {params.currency} via Kashier.
        </p>
      ) : null}

      {phase === "loading" ? <p className="mt-8 text-sm text-muted-foreground">Loading your order…</p> : null}

      {phase === "signin" ? (
        <div className="mt-8">
          <p className="text-sm leading-relaxed text-muted-foreground">
            Sign in to Ceyo on the web with the same account you use in the app, then open this
            checkout link again. Your order stays pending until you pay.
          </p>
          <a
            href="/auth"
            className="mt-4 block rounded-lg bg-foreground px-4 py-3 text-center text-sm font-medium text-background"
          >
            Sign in to Ceyo
          </a>
        </div>
      ) : null}

      {phase === "wrong_account" ? (
        <div className="mt-8">
          <p className="text-sm leading-relaxed">
            This checkout belongs to a different Ceyo account
            {ownerEmailMasked ? <> (<strong>{ownerEmailMasked}</strong>)</> : null}.
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            You are signed in as <strong>{currentEmail || "another account"}</strong>. Sign out,
            sign in with the account above, then open this same link again — the order is still
            pending and payable, nothing was charged.
          </p>
          <button
            type="button"
            onClick={() => {
              void supabase.auth.signOut().then(() => {
                window.location.href = "/auth";
              });
            }}
            className="mt-4 w-full rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-background"
          >
            Sign out and switch account
          </button>
        </div>
      ) : null}

      {phase === "active" ? (
        <p className="mt-8 text-sm leading-relaxed">
          Your Voice Control plan is active. Go back to the app and start talking.
        </p>
      ) : null}

      {phase === "confirming" ? (
        <p className="mt-8 text-sm leading-relaxed text-muted-foreground">
          {message || "Confirming your payment with Kashier…"}
        </p>
      ) : null}

      {phase === "error" ? <p className="mt-8 text-sm leading-relaxed text-rose-500">{message}</p> : null}

      {phase === "ready" || phase === "paying" ? (
        <div>
          <label className={labelCls} htmlFor="vc-card-number">Card number</label>
          <input
            id="vc-card-number"
            className={inputCls}
            inputMode="numeric"
            autoComplete="cc-number"
            value={card.number}
            onChange={(e) => setCard({ ...card, number: e.target.value })}
            placeholder="1234 5678 9012 3456"
          />
          <label className={labelCls} htmlFor="vc-card-name">Name on card</label>
          <input
            id="vc-card-name"
            className={inputCls}
            autoComplete="cc-name"
            value={card.name}
            onChange={(e) => setCard({ ...card, name: e.target.value })}
          />
          <div className="flex gap-3">
            <div className="flex-1">
              <label className={labelCls} htmlFor="vc-card-exp">Expiry (MM/YY)</label>
              <input
                id="vc-card-exp"
                className={inputCls}
                inputMode="numeric"
                autoComplete="cc-exp"
                value={card.exp}
                onChange={(e) => setCard({ ...card, exp: e.target.value })}
                placeholder="MM/YY"
              />
            </div>
            <div className="flex-1">
              <label className={labelCls} htmlFor="vc-card-cvv">CVV</label>
              <input
                id="vc-card-cvv"
                className={inputCls}
                inputMode="numeric"
                autoComplete="cc-csc"
                value={card.cvv}
                onChange={(e) => setCard({ ...card, cvv: e.target.value })}
              />
            </div>
          </div>
          {message ? <p className="mt-4 text-sm text-rose-500">{message}</p> : null}
          <button
            type="button"
            disabled={phase === "paying" || !card.number || !card.name || !card.exp || !card.cvv}
            onClick={() => void pay()}
            className="mt-6 w-full rounded-lg bg-foreground px-4 py-3 text-sm font-medium text-background disabled:opacity-50"
          >
            {phase === "paying" ? "Paying…" : `Pay ${params?.amount ?? ""} ${params?.currency ?? "EGP"}`}
          </button>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
            Card details go directly to Kashier and are never stored by Ceyo. Your plan activates
            only after Kashier confirms the payment to our server.
          </p>
        </div>
      ) : null}
    </main>
  );
}
