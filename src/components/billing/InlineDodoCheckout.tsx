import { useEffect, useState } from "react";

/** Global payment goes to Dodo hosted checkout; Egypt/Arab Kashier stays on our page. */
export function InlineDodoCheckout({ url }: { url: string }) {
  const [error, setError] = useState("");
  useEffect(() => {
    try {
      const host = new URL(url).hostname;
      if (host !== "checkout.dodopayments.com" && host !== "test.checkout.dodopayments.com") throw new Error("Invalid checkout address");
      window.location.assign(url);
    } catch { setError("Payment could not load. Go back and try again."); }
  }, [url]);
  return <>{error ? <p className="cbox-error" role="alert">{error}</p> : <p className="cbox-embedded" aria-label="Secure international payment">Redirecting to secure payment…</p>}</>;
}
