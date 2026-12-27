/** Real plans/checkout page only. Hamza Dec 27: the duplicate new
 * Settings page (CeyoSettings Main/Account/…) is deleted; the old
 * approved Settings list in the preview shell is the only Settings.
 * This file is payment, not settings navigation. */
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { loadPaywallFont } from "@/lib/paywallFont";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/legacyClient";
import { useUsage } from "@/hooks/useUsage";
import { backToPrevious } from "@/hooks/useSmartBack";
import "@/styles/agent-hub.css";
import "@/styles/ceyo.css";
import "@/styles/subscriptions.css";
import "@/styles/plans-paywall.css";
import "@/styles/paywall-extras.css";
const CheckoutSheet = lazy(() => import("@/components/billing/CheckoutSheet").then((m) => ({ default: m.CheckoutSheet })));
import { useUserLang } from "@/lib/authI18n";
import { getAuthState } from "@/lib/authStore";
import { readPageState, writePageState } from "@/lib/pageStateCache";
import { useLocalPlanPrices } from "@/hooks/useLocalPlanPrices";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isPlayApp } from "@/lib/native/playBilling";
import { formatLocalPrice } from "@/lib/payments/localPrices";
import { BROWSER_MINUTE_LIMITS, dailyTokenLimitForPlan, introLadderUsd, priceOf } from "@/lib/payments/plans";
import { Desktop as PhDesktop, UsersThree as PhUsersThree, Globe as PhGlobe, Plugs as PhPlugs, PhoneCall as PhPhoneCall, MoonStars as PhMoonStars, CaretLeft as PhCaretLeft, Lightning as PhLightning } from "@phosphor-icons/react";

const PLANS = [
  { id: "plus", name: "Plus" },
  { id: "pro", name: "Pro" },
  { id: "ultra", name: "Ultra" },
] as const;

const PLAN_TAGLINES: Record<(typeof PLANS)[number]["id"], { en: string; ar: string }> = {
  plus: { en: "Your own team of bots, working in a cloud workspace.", ar: "فريق بوتات خاص بيك، بيشتغل في مساحة شغل سحابية." },
  pro: { en: "Hand over whole projects and let your bots finish them.", ar: "سلّم مشاريع كاملة وسيب البوتات تخلّصها." },
  ultra: { en: "Delegate everything to a team that keeps working.", ar: "سيب كل حاجة على فريق بيفضل شغال." },
};
/** Usage each plan gets compared with Plus, from the EFFECTIVE daily caps
 * (dailyTokenLimitForPlan floors paid plans at the free cap, so raw caps
 * would overstate Pro/Ultra multipliers on the paywall). */
const PLAN_USAGE: Record<(typeof PLANS)[number]["id"], number> = { plus: 1, pro: dailyTokenLimitForPlan("pro") / dailyTokenLimitForPlan("plus"), ultra: dailyTokenLimitForPlan("ultra") / dailyTokenLimitForPlan("plus") };
/** Real Ceyo capabilities (same as the landing page). */
const PLAN_FEATURES: { icon: ReactNode; en: string; ar: string }[] = [
  { icon: <PhDesktop weight="duotone" />, en: "A cloud workspace to run code and build files", ar: "مساحة شغل سحابية لتشغيل الكود وبناء الملفات" },
  { icon: <PhUsersThree weight="duotone" />, en: "Bot groups that finish whole projects", ar: "مجموعات بوتات بتخلّص مشاريع كاملة" },
  { icon: <PhGlobe weight="duotone" />, en: "Browses the web for you", ar: "بيتصفح النت بدالك" },
  { icon: <PhPlugs weight="duotone" />, en: "Connects to your apps after you approve each account; some need your own API key", ar: "بيتربط بتطبيقاتك بعد موافقتك على كل حساب؛ بعضها محتاج مفتاح API بتاعك" },
  { icon: <PhPhoneCall weight="duotone" />, en: "Talk by voice in the app", ar: "كلام بالصوت جوه التطبيق" },
  { icon: <PhMoonStars weight="duotone" />, en: "Routines that run while you sleep", ar: "مهام متكررة بتشتغل وانت نايم" },
];

type CardBilling = { tier: string; interval: string; status: string; nextChargeAt: string | null; cardLast4: string | null } | null;
/** Legacy automatic charge for card billing started earlier: when it happens, which card, and a cancel button. */
function useCardBilling() {
  const owner = getAuthState().userId;
  return useQuery({ queryKey: ["card-billing", owner], enabled: Boolean(owner), staleTime: 0, queryFn: async () => {
    const { data, error } = await supabase.rpc("my_card_billing");
    if (error) throw error;
    return (data ?? null) as CardBilling;
  } });
}

export default function PlansPage() {
  const navigate = useNavigate();
  const usage = useUsage();
  const { plan } = usage;
  const queryClient = useQueryClient();
  // Card billing display is web-only; the Android app uses Google Play.
  const web = !isPlayApp() && !(typeof window !== "undefined" && (window as unknown as { MegsyAndroid?: unknown }).MegsyAndroid);
  const cardBilling = useCardBilling();
  const autoCharge = web && cardBilling.data && (cardBilling.data.status === "active" || cardBilling.data.status === "charging") ? cardBilling.data : null;
  const [cancellingAutoCharge, setCancellingAutoCharge] = useState(false);
  const cancelAutoCharge = async () => {
    if (cancellingAutoCharge) return;
    setCancellingAutoCharge(true);
    try {
      const { error } = await supabase.rpc("cancel_my_card_billing");
      if (error) { toast.error("Could not cancel. Please try again."); return; }
      toast.success("Automatic charge cancelled");
      void queryClient.invalidateQueries({ queryKey: ["card-billing"] });
    } finally { setCancellingAutoCharge(false); }
  };
  const [tab, setTab] = useState(0);
  const [slide, setSlide] = useState<"next" | "prev">("next");
  const [paying, setPaying] = useState(false);
  const [wantYearly, setWantYearly] = useState(false);
  const swipeX = useRef<{ id: number; x: number; y: number; locked: boolean | null; dx: number } | null>(null);
  const swipeClickBlock = useRef(0);
  useEffect(() => { const saved = readPageState(getAuthState().userId, "/settings/plans"); if (saved?.tab !== undefined) setTab(saved.tab); }, []);
  const chooseTab = (value: number) => {
    if (value === tab || value < 0 || value >= PLANS.length) return;
    setSlide(value > tab ? "next" : "prev"); setTab(value); setPaying(false);
    const owner = getAuthState().userId;
    writePageState(owner, "/settings/plans", { ...readPageState(owner, "/settings/plans"), tab: value });
  };
  const p = PLANS[tab];
  // One switch for every plan; a plan without a yearly price stays monthly.
  const hasYearly = priceOf(p.id, "yearly") !== null;
  const yearly = wantYearly && hasYearly;
  const interval = yearly ? "yearly" : "monthly";
  const bestSaving = Math.max(0, ...PLANS.map((x) => {
    const m = priceOf(x.id, "monthly"); const y = priceOf(x.id, "yearly");
    return m && y ? Math.round((1 - y / (m * 12)) * 100) : 0;
  }));
  const localPrices = useLocalPlanPrices(p.id, hasYearly);
  const current = plan?.toLowerCase() === p.id;
  const ar = useUserLang().startsWith("ar");
  const fmt = (v: number | null) => (v !== null && localPrices.currency ? formatLocalPrice(v, localPrices.currency, ar ? "ar" : "en") : "…");
  const shownPrice = fmt(yearly ? localPrices.yearly : localPrices.monthly);
  const regularMonthly = fmt(localPrices.fullMonthly);
  // Per-tier monthly intro ladder (Plus $1/$2/$6, Pro $5/$10/$18,
  // Ultra $10/$20/$36, then the regular price from month four). The
  // current step and its USD price come from the server quote when
  // available; otherwise this tier's published ladder is the fallback.
  const ladderUsd = localPrices.ladderUsd?.length === 3 ? localPrices.ladderUsd : [...introLadderUsd(p.id)];
  const introStep = !yearly && localPrices.introEligible ? Math.min(3, Math.max(1, localPrices.introStep ?? 1)) : null;
  const introUsd = localPrices.introUsd ?? (introStep ? ladderUsd[introStep - 1] : null);
  const per = yearly ? (ar ? "/سنة" : "/yr") : (ar ? "/شهر" : "/mo");
  const tagline = PLAN_TAGLINES[p.id][ar ? "ar" : "en"];
  // The paywall's display face loads only when this page opens.
  useEffect(() => { loadPaywallFont(); }, []);
  return (
    <div className="agent-hub ceyo-page subscription-page ceyo-paywall" data-tier={p.id} dir={ar ? "rtl" : "ltr"}>
      <div className="paywall-scroll">
        <header className="paywall-top">
          <button type="button" className="paywall-close paywall-back" aria-label={ar ? "رجوع" : "Back"} onClick={() => backToPrevious(() => navigate("/", { replace: true }))}><PhCaretLeft weight="bold" /></button>
        </header>
        <h1 className="paywall-mark" aria-label={`Ceyo ${p.name}`} dir="ltr">
          <span className="paywall-row paywall-row-brand" aria-hidden>{"CEYO".split("").map((c, i) => <i key={i}>{c}</i>)}</span>
          <span className="paywall-row paywall-row-tier" aria-hidden key={p.id}>{p.name.toUpperCase().split("").map((c, i) => <i key={i} style={{ animationDelay: `${i * 40}ms` }}>{c}</i>)}</span>
        </h1>
        <p className="paywall-tagline">{tagline}</p>
        <div className="paywall-tabs" role="tablist" aria-label="Plans" style={{ "--i": tab, "--n": PLANS.length } as CSSProperties}>
          <span className="paywall-tabs-pill" aria-hidden />
          {PLANS.map((x, i) => <button type="button" key={x.id} role="tab" aria-selected={i === tab} aria-controls="subscription-details" tabIndex={i === tab ? 0 : -1} onClick={() => chooseTab(i)} onKeyDown={(e) => { const next = e.key === "ArrowRight" ? (i + (ar ? -1 : 1) + PLANS.length) % PLANS.length : e.key === "ArrowLeft" ? (i + (ar ? 1 : -1) + PLANS.length) % PLANS.length : e.key === "Home" ? 0 : e.key === "End" ? PLANS.length - 1 : null; if (next !== null) { e.preventDefault(); chooseTab(next); requestAnimationFrame(() => document.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()); } }}>{x.name}</button>)}
        </div>
        <section
          id="subscription-details" className="paywall-card" role="tabpanel" aria-label={p.name}
          onPointerDown={(e) => { if (e.pointerType !== "mouse" && !swipeX.current) swipeX.current = { id: e.pointerId, x: e.clientX, y: e.clientY, locked: null, dx: 0 }; }}
          onPointerMove={(e) => {
            const sw = swipeX.current; if (!sw || e.pointerId !== sw.id) return;
            const dx = e.clientX - sw.x; const dy = e.clientY - sw.y;
            if (sw.locked === null && (Math.abs(dx) > 10 || Math.abs(dy) > 10)) sw.locked = Math.abs(dx) > Math.abs(dy) * 1.4;
            if (!sw.locked) return;
            sw.dx = dx;
            // Follow the finger with resistance; the card springs back on release.
            const pull = Math.sign(dx) * Math.min(72, Math.abs(dx) * 0.45);
            e.currentTarget.style.transition = "none";
            e.currentTarget.style.transform = `translate3d(${pull}px,0,0)`;
          }}
          onPointerUp={(e) => {
            const sw = swipeX.current; swipeX.current = null;
            e.currentTarget.style.transition = "transform .3s cubic-bezier(.22,1,.36,1)";
            e.currentTarget.style.transform = "";
            if (!sw || e.pointerId !== sw.id || !sw.locked) return;
            const dx = sw.dx * (ar ? -1 : 1);
            if (Math.abs(dx) > 56) { swipeClickBlock.current = Date.now(); chooseTab(tab + (dx < 0 ? 1 : -1)); }
          }}
          onPointerCancel={(e) => { swipeX.current = null; e.currentTarget.style.transition = "transform .3s cubic-bezier(.22,1,.36,1)"; e.currentTarget.style.transform = ""; }}
          onClickCapture={(e) => { if (Date.now() - swipeClickBlock.current < 350) { e.preventDefault(); e.stopPropagation(); } }}
        >
          <div className="paywall-card-body" key={p.id} data-slide={slide}>
          <div className="paywall-card-head">
            <p className="paywall-price paywall-price-stacked" dir="auto">{introStep && localPrices.discountPercent > 0 && <span className="paywall-price-was"><s aria-label={ar ? `السعر قبل الخصم ${regularMonthly}` : `Regular price ${regularMonthly}`}>{regularMonthly}</s><em className="paywall-discount" dir="ltr">-{localPrices.discountPercent}%</em></span>}<span className="paywall-price-main"><strong>{shownPrice}</strong><span className="paywall-price-per">{per}</span></span></p>
            <span className="paywall-usage" aria-label={PLAN_USAGE[p.id] === 1 ? (ar ? "الاستخدام الأساسي" : "Standard usage") : (ar ? `استخدام ${PLAN_USAGE[p.id]} أضعاف Plus` : `${PLAN_USAGE[p.id]} times the usage of Plus`)}>
              <PhLightning weight="fill" aria-hidden className="paywall-usage-bolt" />
              <span className="paywall-usage-x" dir="ltr">x{PLAN_USAGE[p.id]}</span>
              <span>{ar ? "استخدام" : "usage"}</span>
            </span>
          </div>
          <ul className="paywall-features">{PLAN_FEATURES.map((f) => <li key={f.en}><span className="paywall-ico">{f.icon}</span><span>{ar ? f.ar : f.en}</span></li>)}</ul>
          <p className="paywall-fine">{ar ? `${p.name}: بوتات وفرق أكتر من غير حد ثابت لعدد البوتات، و${BROWSER_MINUTE_LIMITS[p.id]} دقيقة تصفح في الشهر${p.id === "ultra" ? "، وحد استخدام يومي أعلى" : " — حد الاستخدام اليومي الأعلى في Ultra بس"}.` : `${p.name}: more bots and teams with no fixed bot cap, and ${BROWSER_MINUTE_LIMITS[p.id]} browser minutes a month${p.id === "ultra" ? ", plus a higher daily usage allowance" : " — only Ultra raises the daily usage allowance"}.`}</p>
          </div>
          <button type="button" role="switch" aria-checked={wantYearly} className="paywall-yearly" onClick={() => setWantYearly((v) => !v)}>
            <span>{ar ? "ادفع سنوي" : "Pay yearly"}{bestSaving > 0 && <em>{ar ? `وفّر ${bestSaving}%` : `Save ${bestSaving}%`}</em>}</span>
            <i aria-hidden />
          </button>
          <button type="button" className="paywall-cta" disabled={current || !localPrices.ready || usage.isPending || usage.isError} onClick={() => setPaying(true)}>
            <span>{current ? (ar ? "باقتك الحالية" : "Current plan") : ar ? `اشترك في ${p.name}` : `Upgrade to ${p.name}`}</span>
          </button>
        </section>
        <footer className="paywall-foot">
          {localPrices.error && <button type="button" className="paywall-link" onClick={localPrices.retry}>{ar ? "تعذر تحميل السعر · إعادة المحاولة" : "Price unavailable · Retry"}</button>}
          {!yearly && <p className="paywall-fine paywall-ladder" dir="auto">
            {ar
              ? `${p.name}: الشهر الأول $${ladderUsd[0]}، التاني $${ladderUsd[1]}، التالت $${ladderUsd[2]}، وبعدها ${regularMonthly}${per} من الشهر الرابع.${localPrices.currency === "EGP" ? " بتدفع بما يعادلها بالجنيه وبيظهر قبل الدفع." : ""}`
              : `${p.name} intro: $${ladderUsd[0]} month 1, $${ladderUsd[1]} month 2, $${ladderUsd[2]} month 3, then ${regularMonthly}${per} from month 4.${localPrices.currency === "EGP" ? " Charged as the EGP equivalent, shown before you pay." : ""}`}
          </p>}
          <p className="paywall-fine" dir="auto">
            {ar ? `${shownPrice}${per}. الغِ في أي وقت.` : `${shownPrice}${per}. Cancel anytime.`}
            {wantYearly && !hasYearly && (ar ? ` باقة ${p.name} شهري بس حاليًا.` : ` ${p.name} is monthly only for now.`)}
          </p>
          {autoCharge && <p className="paywall-fine" role="status">{ar ? <>خصم تلقائي {autoCharge.nextChargeAt ? <>يوم <span dir="auto" className="ceyo-date">{new Date(autoCharge.nextChargeAt).toLocaleDateString("ar")}</span></> : ""}{autoCharge.cardLast4 ? ` من البطاقة المنتهية بـ ${autoCharge.cardLast4}` : ""}. </> : <>Automatic charge{autoCharge.nextChargeAt ? <> on <span dir="auto" className="ceyo-date">{new Date(autoCharge.nextChargeAt).toLocaleDateString()}</span></> : ""}{autoCharge.cardLast4 ? ` to the card ending ${autoCharge.cardLast4}` : ""}. </>}<button type="button" className="paywall-link paywall-inline" disabled={cancellingAutoCharge} onClick={() => void cancelAutoCharge()}>{ar ? "إلغاء الخصم التلقائي" : "Cancel automatic charge"}</button></p>}
          {localPrices.approximate && <p className="paywall-fine">{ar ? "السعر المحلي تقريبي، والنهائي بيظهر وقت الدفع." : "Approximate price; final amount at checkout."}</p>}
          {localPrices.methods?.length > 0 && <p className="paywall-fine">{ar ? `طرق الدفع عندك: ${localPrices.methods.map((m) => m === "Card" ? "بطاقة" : m === "Vodafone Cash" ? "فودافون كاش" : m).join(" · ")}` : `Your payment methods: ${localPrices.methods.join(" · ")}`}</p>}
          {web && localPrices.provider === "kashier" && localPrices.country && localPrices.country !== "EG" && <p className="paywall-fine">{ar ? "الدفع بالبطاقة وبيتخصم بالجنيه المصري (EGP) عن طريق Kashier؛ المبلغ النهائي بيظهر وقت الدفع." : "Card payment is charged in Egyptian pounds (EGP) through Kashier; final amount at checkout."}</p>}
          <nav className="paywall-legal" aria-label={ar ? "روابط قانونية" : "Legal"}>
            <a href="/privacy">{ar ? "الخصوصية" : "Privacy"}</a><span aria-hidden>·</span>
            <a href="/terms">{ar ? "الشروط" : "Terms"}</a><span aria-hidden>·</span>
            <a href="/subscription-terms">{ar ? "شروط الاشتراك" : "Subscription terms"}</a><span aria-hidden>·</span>
            <a href="/refund">{ar ? "الاسترجاع" : "Refunds"}</a><span aria-hidden>·</span>
            <a href="/contact">{ar ? "تواصل معانا" : "Contact"}</a>
          </nav>
        </footer>
      </div>
      {paying && <Suspense fallback={null}><CheckoutSheet tier={p.id} name={p.name} interval={interval} onClose={() => setPaying(false)} /></Suspense>}
    </div>
  );
}

