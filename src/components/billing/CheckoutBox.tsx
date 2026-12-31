/** White bottom payment box (summary → payment methods), matching the user's checkout screenshots. */
import { useState, type ReactNode } from "react";
import { BrandGhost } from "@/components/brand/BrandGhost";
import { ArrowLeft, Check, ChevronRight, CreditCard, Loader2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRAND_MARKS } from "@/lib/payments/brandMarks";

export type BoxMethod = "card" | "wallet" | "google_pay";

type MarkKey = "visa" | "mastercard" | "googlepay" | "applepay" | "vodafone" | "paypal" | "klarna" | "afterpay" | "pix" | "alipay" | "wechat" | "cashapp" | "revolut" | "kakaotalk" | "naver" | "americanexpress";
/** Real brand mark per server-quoted local method name. */
const METHOD_MARKS: Record<string, MarkKey> = {
  "Apple Pay": "applepay", "Google Pay": "googlepay", "Vodafone Cash": "vodafone",
  PayPal: "paypal", Klarna: "klarna", Afterpay: "afterpay", Pix: "pix",
  "Alipay HK": "alipay", Alipay: "alipay", "WeChat Pay": "wechat",
  "Cash App Pay": "cashapp", "Revolut Pay": "revolut", "Kakao Pay": "kakaotalk", "Naver Pay": "naver",
};
const Mark = ({ k }: { k: MarkKey }) => {
  if (k === "mastercard") return <svg viewBox="0 0 32 20" className="cbox-mark-svg cbox-mark-wide"><circle cx="11" cy="10" r="8" fill="#EB001B" /><circle cx="21" cy="10" r="8" fill="#F79E1B" fillOpacity=".95" /></svg>;
  const m = BRAND_MARKS[k];
  const fill = k === "klarna" || k === "afterpay" ? "#17120F" : `#${m.hex}`;
  return <svg viewBox="0 0 24 24" className="cbox-mark-svg cbox-mark-wide" role="img" aria-label={m.title}><path d={m.path} fill={fill} /></svg>;
};
const Tile = ({ k }: { k: Parameters<typeof Mark>[0]["k"] }) => <span className="cbox-tile"><Mark k={k} /></span>;

export function CheckoutBox({ name, subtitle, total, kashier, wallet = false, methods, busy, error, blocked, onPay, children, heading, onBack, note }: {
  name: string; subtitle: string; total: string; kashier: boolean | null;
  /** Server-quoted methods for the billing country, local methods first. */
  methods?: string[];
  /** Vodafone Cash option: Egypt quotes only. Non-Egypt Kashier buyers see card only. */
  wallet?: boolean;
  busy: boolean; error: string;
  /** Preview offer: every pay button stays off. */
  blocked?: boolean;
  onPay: (m: BoxMethod) => void;
  children?: ReactNode; heading?: string; onBack?: () => void;
  /** Price disclosure shown before choosing a method and before paying. */
  note?: ReactNode;
}) {
  const [view, setView] = useState<"summary" | "methods">("methods");
  const [method, setMethod] = useState<BoxMethod | null>(null);
  const label = method === "wallet" ? "Vodafone Cash" : method === "google_pay" ? "Google Pay" : method === "card" ? "Card" : "Add card";
  // Selecting a method opens its details immediately (card number entry
  // for Card, wallet number for Vodafone Cash) — never an intermediate
  // "Tap to change" + Subscribe summary step (owner Dec 31).
  const pick = (m: BoxMethod) => { setMethod(m); setView("summary"); onPay(m); };

  if (view === "methods") return (
    <div className={`cbox${kashier ? " cbox-dark" : ""}`} role="group" aria-label="Payment methods">
      <div className="cbox-head"><h2>Configure your plan</h2></div>
      <div className="cbox-summary">
        <BrandGhost size={40} className="cbox-logo" />
        <div className="cbox-plan"><b>{name}</b><small>{subtitle}</small></div>
        <strong className="cbox-price">{total}</strong>
      </div>
      {note}
      <p className="cbox-note" role="note">Pay with</p>
      {kashier && wallet ? (<Button variant="ghost" type="button" className="cbox-option cbox-vodafone" disabled={busy || kashier === null} onClick={() => pick("wallet")}><Tile k="vodafone" /><span><b>Vodafone Cash</b><small>Approve the payment on your phone</small></span>{method === "wallet" && <Check className="cbox-check" />}</Button>) : null}{(methods ?? []).filter((m) => m !== "Card" && m !== "Vodafone Cash" && m !== "Google Pay" && m !== "Apple Pay").map((m) => (
        <Button key={m} variant="ghost" type="button" className="cbox-option" disabled={busy || kashier === null} onClick={() => pick("google_pay")}>{METHOD_MARKS[m] ? <Tile k={METHOD_MARKS[m]} /> : <span className="cbox-tile"><Wallet /></span>}<span><b>{m}</b><small>Local payment method</small></span></Button>
      ))}
      {false && wallet ? (
        <Button variant="ghost" type="button" className="cbox-option" disabled={busy || kashier === null} onClick={() => pick("wallet")}><Tile k="vodafone" /><span><b>Vodafone Cash</b><small>Approve the payment on your phone</small></span>{method === "wallet" && <Check className="cbox-check" />}</Button>
      ) : !kashier && kashier !== null ? (<>
        {(methods ?? []).includes("Apple Pay") && <Button variant="ghost" type="button" className="cbox-option" disabled={busy || kashier === null} onClick={() => pick("google_pay")}><Tile k="applepay" /><span><b>Apple Pay</b><small>Pay with Apple Pay</small></span></Button>}
        {(methods ?? []).includes("Google Pay") && <Button variant="ghost" type="button" className="cbox-option" disabled={busy || kashier === null} onClick={() => pick("google_pay")}><Tile k="googlepay" /><span><b>Google Pay</b><small>Pay with your Google account</small></span>{method === "google_pay" && <Check className="cbox-check" />}</Button>}
      </>) : null}
      <div className="cbox-or" role="separator" aria-label="or"><span>OR</span></div>
      <Button variant="ghost" type="button" className="cbox-option" disabled={busy || kashier === null} onClick={() => pick("card")}><span className="cbox-tile"><CreditCard /></span><span><b>Card</b><small>Visa or Mastercard</small></span><span className="cbox-marks"><Tile k="visa" /><Tile k="mastercard" /><Tile k="americanexpress" /></span></Button>
      {error && !children && <p role="alert" className="cbox-error">{error}</p>}
      {children ?? <><h3 className="cbox-section">New payment method</h3><h3 className="cbox-section">Billing information</h3><p className="cbox-note">Billing details are confirmed before you pay.</p><Button variant="ghost" type="button" className="cbox-cta cbox-cta-light" disabled={blocked || busy || kashier === null} onClick={() => onPay(kashier && wallet ? "wallet" : "card")}>{busy ? <Loader2 className="cbox-spin" /> : "Agree, Subscribe & Pay"}</Button></>}<p className="cbox-terms">By subscribing you agree to the <a href="/subscription-terms">Subscription terms</a> and <a href="/terms">Terms</a>. Cancel anytime.</p>
      <p className="cbox-security">Secure payment via {kashier ? "Kashier" : "Dodo Payments"}</p>
    </div>
  );

  return (
    <div className={`cbox${kashier ? " cbox-dark" : ""}`} role="group" aria-label="Checkout">
      <div className="cbox-summary">
        <BrandGhost size={40} className="cbox-logo" />
        <div className="cbox-plan"><b>{name}</b><small>{subtitle}</small></div>
        <strong className="cbox-price">{total}</strong>
      </div>
      {note}
      {children ? <><div className="cbox-head">{onBack && <Button variant="ghost" type="button" className="cbox-back" aria-label="Back to payment methods" disabled={busy} onClick={() => { setView("methods"); onBack(); }}><ArrowLeft /></Button>}<h2>{heading}</h2></div><div className="cbox-body">{children}</div></> : <><Button variant="ghost" type="button" className="cbox-pay-row" onClick={() => setView("methods")} disabled={kashier === null || busy}>
        <span className="cbox-row-icon">{method && method !== "card" ? <Mark k={method === "wallet" ? "vodafone" : "googlepay"} /> : <CreditCard />}</span>
        <span><b>{label}</b><small>{method ? "Tap to change" : "Tap to choose how to pay"}</small></span>
        <span className="cbox-chev"><ChevronRight /></span>
      </Button>
      {error && <p role="alert" className="cbox-error">{error}</p>}
      <Button variant="ghost" type="button" className="cbox-cta" disabled={blocked || busy || kashier === null} onClick={() => method ? onPay(method) : setView("methods")}>
        {busy ? <Loader2 className="cbox-spin" /> : "Subscribe"}
      </Button></>}
      <div className="cbox-brands"><Tile k="visa" /><Tile k="mastercard" /><Tile k="americanexpress" />{kashier && wallet ? <Tile k="vodafone" /> : kashier === false ? <><Tile k="applepay" /><Tile k="googlepay" /></> : null}</div>
    </div>
  );
}
