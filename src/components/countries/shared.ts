/** Shared pieces for the per-country landing pages: types, escaping, SEO head, fonts, pricing data and footer. */
import { EGYPT_PLAN_PRICES_EGP, PLAN_DAILY_TOKEN_LIMITS, PLAN_PRICES } from "@/lib/payments/plans";

export type CountryData = {
  code: string; lang: string; name: string; nameEn: string; nameAr: string; city: string; dir: "ltr" | "rtl";
  flag: string[]; title: string; description: string; eyebrow: string; h1: string; accent: string; sub: string;
  audience: string; manifesto: string;
  uses: { t: string; d: string }[]; steps: { t: string; d: string }[];
  chapters: { k: string; t: string; d: string }[]; highlights: string[];
  faq: { q: string; a: string }[]; landmarks: { name: string; wiki: string }[];
  images: { src: string; alt: string }[];
  ui: Record<string, string>;
};

export type Ctx = {
  d: CountryData;
  /** Signup link into the web app (keeps the marketer ?ref). */
  signup: (plan?: string) => string;
  /** Full <head> extras: title, description, canonical, og, JSON-LD and fonts. */
  head: string;
  /** Font stack for the page's script, appended after the design's own font. */
  script: string;
  /** Footer link block: every country and every comparison. */
  links: string;
};

export const esc = (v: unknown) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export const img = (d: CountryData, i: number) => d.images[i % Math.max(1, d.images.length)] ?? { src: "", alt: d.name };
export const ui = (d: CountryData, k: string, fallback: string) => d.ui?.[k] || fallback;

/** Wraps the accent words of the headline in <em>. */
export function headline(d: CountryData, tag = "em") {
  const h = esc(d.h1), a = esc(d.accent || "");
  return a && h.includes(a) ? h.replace(a, `<${tag}>${a}</${tag}>`) : h;
}

/** Monthly plans for a country page. Egypt pays the fixed local price
 * (Plus EGP 350/month via Kashier, from plans.ts — never FX-converted);
 * every other country sees the USD catalogue price. */
export function plansFor(code: string, lang = "en") {
  const egypt = code.toLowerCase() === "eg";
  return (["plus", "pro", "ultra"] as const).map((tier) => {
    const price = (egypt ? EGYPT_PLAN_PRICES_EGP[tier].monthly : PLAN_PRICES[tier].monthly) ?? 0;
    return {
      tier, name: tier[0].toUpperCase() + tier.slice(1), price,
      currency: egypt ? "EGP" : "USD",
      display: egypt ? (lang === "ar" ? `${price} جنيه` : `EGP ${price}`) : `$${price}`,
      popular: tier === "pro", daily: PLAN_DAILY_TOKEN_LIMITS[tier],
    };
  });
}
export const PLANS = plansFor("us");

/** Per-plan daily token limit, in the page's own language (English when untranslated). */
const DAILY_TOKENS: Record<string, string> = {
  en: "{n} tokens a day", ar: "{n} توكن في اليوم", fr: "{n} jetons par jour", es: "{n} tokens al día", pt: "{n} tokens por dia",
  ru: "{n} токенов в день", de: "{n} Token pro Tag", it: "{n} token al giorno", nl: "{n} tokens per dag", tr: "günde {n} token",
  uk: "{n} токенів на день", pl: "{n} tokenów dziennie", ro: "{n} tokenuri pe zi", cs: "{n} tokenů denně", el: "{n} token την ημέρα",
  hi: "प्रतिदिन {n} टोकन", zh: "每天 {n} 个词元", ja: "1日{n}トークン", ko: "하루 {n} 토큰", fa: "{n} توکن در روز",
  he: "{n} אסימונים ביום", sv: "{n} token per dag", da: "{n} tokens om dagen", fi: "{n} tokenia päivässä", no: "{n} tokens per dag",
  id: "{n} token per hari", ms: "{n} token sehari", bg: "{n} токена на ден", hr: "{n} tokena dnevno", sr: "{n} токена дневно",
  hu: "napi {n} token", sk: "{n} tokenov denne", sl: "{n} žetonov na dan", et: "{n} tokenit päevas", lv: "{n} žetonu dienā",
  lt: "{n} žetonų per dieną", vi: "{n} token mỗi ngày", th: "{n} โทเคนต่อวัน", bn: "প্রতিদিন {n} টোকেন", ur: "روزانہ {n} ٹوکن",
  sw: "token {n} kwa siku", af: "{n} tokens per dag", ca: "{n} tokens al dia", eu: "eguneko {n} token", gl: "{n} tokens ao día",
  cy: "{n} tocyn y dydd", ga: "{n} comhartha in aghaidh an lae", mt: "{n} token kuljum", is: "{n} tákn á dag",
  sq: "{n} tokenë në ditë", mk: "{n} токени дневно", hy: "օրական {n} թոքեն", ka: "დღეში {n} ტოკენი",
  az: "gündə {n} token", bs: "{n} tokena dnevno",
};
export function dailyTokensText(lang: string, tokens: number): string {
  void lang; void tokens; return ""; // Token numbers are never shown publicly.
}

/** "Start free" in the page's own language (English when untranslated). */
const START_FREE: Record<string, string> = {
  en: "Start free", ar: "ابدأ مجانًا", fr: "Commencer gratuitement", es: "Empezar gratis", pt: "Começar grátis",
  ru: "Начать бесплатно", de: "Kostenlos starten", it: "Inizia gratis", nl: "Gratis starten", tr: "Ücretsiz başla",
  uk: "Почати безкоштовно", pl: "Zacznij za darmo", ro: "Începe gratuit", cs: "Začít zdarma", el: "Ξεκινήστε δωρεάν",
  hi: "निःशुल्क शुरू करें", zh: "免费开始", ja: "無料で始める", ko: "무료로 시작하기", fa: "شروع رایگان",
  he: "התחל בחינם", sv: "Börja gratis", da: "Start gratis", fi: "Aloita ilmaiseksi", no: "Start gratis",
  id: "Mulai gratis", ms: "Mula percuma", bg: "Започнете безплатно", hr: "Započni besplatno", sr: "Почни бесплатно",
  hu: "Kezdés ingyen", sk: "Začať zadarmo", sl: "Začni brezplačno", et: "Alusta tasuta", lv: "Sākt bez maksas",
  lt: "Pradėti nemokamai", vi: "Bắt đầu miễn phí", th: "เริ่มใช้ฟรี", bn: "বিনামূল্যে শুরু করুন", ur: "مفت شروع کریں",
  sw: "Anza bure", af: "Begin gratis", ca: "Comença gratis", eu: "Hasi doan", gl: "Comezar gratis",
  cy: "Dechrau am ddim", ga: "Tosaigh saor in aisce", mt: "Ibda b'xejn", is: "Byrja ókeypis",
  sq: "Fillo falas", mk: "Започни бесплатно", hy: "Սկսել անվճար", ka: "დაიწყე უფასოდ",
  az: "Pulsuz başla", bs: "Započni besplatno",
};

/** Correct public pricing copy (no token numbers, no cancelled 3-day trial). */
const PRICING_TEXT: Record<string, string> = {
  en: "Free to start, no card. Paid plans give you more daily usage: Plus $20, Pro $60 and Ultra $120 a month.",
  ar: "ابدأ مجانًا من غير بطاقة. الباقات المدفوعة بتديك استخدام يومي أكبر: Plus بـ20 دولار، وPro بـ60 دولار، وUltra بـ120 دولار في الشهر.",
  fr: "Commencez gratuitement, sans carte. Les formules payantes offrent plus d'utilisation quotidienne : Plus 20 $, Pro 60 $ et Ultra 120 $ par mois.",
  es: "Empieza gratis, sin tarjeta. Los planes de pago ofrecen más uso diario: Plus 20 $, Pro 60 $ y Ultra 120 $ al mes.",
  pt: "Comece grátis, sem cartão. Os planos pagos oferecem mais uso diário: Plus US$ 20, Pro US$ 60 e Ultra US$ 120 por mês.",
  ru: "Начните бесплатно, без карты. Платные тарифы дают больше ежедневного использования: Plus — 20 $, Pro — 60 $, Ultra — 120 $ в месяц.",
  de: "Kostenlos starten, ohne Karte. Bezahlte Pläne bieten mehr tägliche Nutzung: Plus 20 $, Pro 60 $ und Ultra 120 $ pro Monat.",
  nl: "Start gratis, zonder kaart. Betaalde plannen geven meer dagelijks gebruik: Plus $20, Pro $60 en Ultra $120 per maand.",
  it: "Inizia gratis, senza carta. I piani a pagamento offrono più utilizzo giornaliero: Plus 20 $, Pro 60 $ e Ultra 120 $ al mese.",
  fa: "رایگان و بدون کارت شروع کنید. طرح‌های پولی استفاده روزانه بیشتری می‌دهند: Plus ماهانه ۲۰ دلار، Pro ماهانه ۶۰ دلار و Ultra ماهانه ۱۲۰ دلار.",
  zh: "免费开始，无需银行卡。付费计划提供更多每日用量：Plus 每月 20 美元，Pro 每月 60 美元，Ultra 每月 120 美元。",
  hi: "मुफ़्त शुरू करें, कार्ड की ज़रूरत नहीं। पेड प्लान में रोज़ ज़्यादा उपयोग मिलता है: Plus $20, Pro $60 और Ultra $120 प्रति माह।",
  tr: "Ücretsiz başlayın, kart gerekmez. Ücretli planlar daha fazla günlük kullanım verir: Plus ayda 20 $, Pro 60 $, Ultra 120 $.",
  sw: "Anza bure, bila kadi. Mipango ya kulipia hutoa matumizi zaidi ya kila siku: Plus $20, Pro $60 na Ultra $120 kwa mwezi.",
  so: "Ku bilow bilaash, kaar la'aan. Qorshayaasha lacagta leh waxay bixiyaan isticmaal maalinle oo badan: Plus $20, Pro $60 iyo Ultra $120 bishii.",
};
/** Egypt's fixed local prices in words (Plus 350 / Pro 1,050 / Ultra 2,100 EGP). */
const EGYPT_PRICING_TEXT: Record<string, string> = {
  en: `Free to start, no card. In Egypt, paid plans are Plus EGP ${EGYPT_PLAN_PRICES_EGP.plus.monthly}, Pro EGP ${EGYPT_PLAN_PRICES_EGP.pro.monthly} and Ultra EGP ${EGYPT_PLAN_PRICES_EGP.ultra.monthly} a month, paid locally by card or Vodafone Cash.`,
  ar: `ابدأ مجانًا من غير بطاقة. في مصر الباقات المدفوعة: Plus بـ${EGYPT_PLAN_PRICES_EGP.plus.monthly} جنيه، وPro بـ${EGYPT_PLAN_PRICES_EGP.pro.monthly} جنيه، وUltra بـ${EGYPT_PLAN_PRICES_EGP.ultra.monthly} جنيه في الشهر، وتدفع محليًا بالبطاقة أو فودافون كاش.`,
};
export const pricingText = (lang: string, code = "") =>
  code.toLowerCase() === "eg" ? (EGYPT_PRICING_TEXT[lang] ?? EGYPT_PRICING_TEXT.en) : (PRICING_TEXT[lang] ?? PRICING_TEXT.en);

/** Stale generated copy: cancelled 3-day trial and/or token wording/numbers,
 *  in every language the country data ships in. The day-word list covers the
 *  generated locales (dies/ditë/dias/jours/Tage/giorni/дней/dni/zile/dage/
 *  dagar/dagen/gün/hari/araw/ngày/วัน/दिन/天/일/أيام/روز/ימים/dana/denní/
 *  päeva/dienas/ημερών/napos…); token stems likewise. A bare "3 steps" or
 *  "Web3" is not stale — the 3 must sit next to a day word. Broken copy left
 *  by the old number-stripper ("Plus , Pro , Ultra") is stale too. */
export const STALE_PRICING = new RegExp([
  "3\\s*[-–]?\\s*(?:day|dies|ditë|ditore|ditës|dias|días|jours|tage|tägig|giorni|дн|dni|zile|dage|dagar|dagen|gün|hari|araw|ngày|วัน|दिन|天|日間|일|أيام|ايام|روز|ימים|dana|denní|dny|dní|päeva|dienas|dienų|ημ[έε]ρ|päiv|daags|dnevn|денн|дзён|dager|napos|nap|diena|maalmood|օրյա|օր|დღე|kun|kunun|dita|ditësh)",
  "three[- ]day|٣\\s*(?:أيام|ايام)",
  "tokens?|jetons?|токен|توكن|توکن|词元|トークン|토큰|टोकन|টোকেন|ٹوکن|โทเคน|թոքեն|ტოკენ|žeton|tocyn|tákn|tokenë|tokeni|tokenu|tokena|tokenov|tokenů|tokenit|tokenų|tokenia|tokenów|tokenuri",
  "\\b1[.,\\s]000[.,\\s]000\\b",
  "Plus\\s*,\\s*Pro\\s*,?\\s*(?:and|e|y|et|und|i|și|و)?\\s*Ultra\\s*,?\\s*$",
].join("|"), "i");

/** Returns a copy with every stale pricing/trial field replaced by correct public copy.
 *  Applied at serve time so all country pages (visible text, meta description and
 *  FAQ JSON-LD) stay truthful even though the generated data files still contain
 *  the old wording. Every copy field is walked — description/sub/manifesto/uses/
 *  chapters included — not only faq/steps/highlights/ui. Identity and asset
 *  fields (code/lang/dir/flag/images/landmarks) are never rewritten. */
export function cleanCountryData(d: CountryData): CountryData {
  const fix = (v: string) => (STALE_PRICING.test(v) ? pricingText(d.lang, d.code) : v);
  const walk = (v: unknown): unknown => {
    if (typeof v === "string") return fix(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const { code, lang, dir, flag, images, landmarks, ...copy } = d;
  const cleaned = { code, lang, dir, flag, images, landmarks, ...(walk(copy) as Omit<CountryData, "code" | "lang" | "dir" | "flag" | "images" | "landmarks">) };
  // Egypt's page must state the fixed local price above the plan cards too,
  // not only in the cards/FAQ (the generated copy carries no local price).
  if (code.toLowerCase() === "eg") cleaned.ui = { ...cleaned.ui, pricingBody: pricingText(lang, code) };
  return cleaned;
}

export function startFreeText(lang: string): string {
  return START_FREE[lang] ?? START_FREE.en;
}

/** Google font for scripts that Latin display fonts cannot draw. */
const SCRIPT_FONTS: Record<string, string> = {
  ar: "Noto Sans Arabic", fa: "Noto Sans Arabic", ur: "Noto Sans Arabic", he: "Noto Sans Hebrew", hi: "Noto Sans Devanagari", ne: "Noto Sans Devanagari",
  bn: "Noto Sans Bengali", ja: "Noto Sans JP", ko: "Noto Sans KR", th: "Noto Sans Thai", km: "Noto Sans Khmer", lo: "Noto Sans Lao", my: "Noto Sans Myanmar",
  si: "Noto Sans Sinhala", ka: "Noto Sans Georgian", hy: "Noto Sans Armenian", am: "Noto Sans Ethiopic",
};
export function scriptFont(lang: string, code: string): { family: string | null; stack: string } {
  const family = lang === "zh" ? (code === "tw" ? "Noto Sans TC" : "Noto Sans SC") : SCRIPT_FONTS[lang] ?? null;
  return { family, stack: `${family ? `"${family}",` : ""}"Noto Sans",system-ui,-apple-system,"Segoe UI",sans-serif` };
}
export const fontLink = (families: string[]) =>
  `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join("&")}&display=swap">`;

export function pageHead(d: CountryData, origin: string, path: string, scriptFamily: string | null) {
  const url = origin + path;
  const image = d.images[0]?.src;
  const ld = [
    { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Ceyo", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android", url, inLanguage: d.lang, areaServed: { "@type": "Country", name: d.nameEn },
      description: d.description, offers: plansFor(d.code, d.lang).map((p) => ({ "@type": "Offer", name: p.name, price: p.price, priceCurrency: p.currency })) },
    { "@context": "https://schema.org", "@type": "FAQPage", inLanguage: d.lang, mainEntity: d.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Ceyo", item: origin + "/" }, { "@type": "ListItem", position: 2, name: d.name, item: url }] },
  ];
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title><meta name="description" content="${esc(d.description)}"><link rel="canonical" href="${esc(url)}"><link rel="alternate" hreflang="${esc(d.lang)}-${d.code.toUpperCase()}" href="${esc(url)}"><link rel="alternate" hreflang="x-default" href="${esc(url)}"><meta property="og:type" content="website"><meta property="og:title" content="${esc(d.title)}"><meta property="og:description" content="${esc(d.description)}"><meta property="og:url" content="${esc(url)}"><meta property="og:locale" content="${esc(d.lang)}_${d.code.toUpperCase()}">${image ? `<meta property="og:image" content="${esc(image)}"><meta name="twitter:image" content="${esc(image)}">` : ""}<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(d.title)}"><meta name="twitter:description" content="${esc(d.description)}"><link rel="icon" href="/favicon.ico">${scriptFamily ? fontLink([scriptFamily.replace(/ /g, "+") + ":wght@400;500;600;700"]) : ""}<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>`;
}

/** Splits text into word spans in the browser (Intl.Segmenter keeps Arabic, Thai and CJK shaping intact). */
export const SPLIT_JS = `function ceyoSplit(el,unit){var t=el.textContent;el.textContent='';var lang=document.documentElement.lang;var parts=[];try{var s=new Intl.Segmenter(lang,{granularity:unit==='char'&&!/^(ar|fa|ur|he|hi|ne|bn|th|km|lo|my|si|am)$/.test(lang)?'grapheme':'word'});for(var x of s.segment(t))parts.push(x.segment)}catch(e){parts=t.split(/(\\s+)/)}var out=[];parts.forEach(function(p){if(/^\\s+$/.test(p)){el.appendChild(document.createTextNode(p));return}var sp=document.createElement('span');sp.className='sx';sp.textContent=p;el.appendChild(sp);out.push(sp)});return out}`;

/** One reveal-on-scroll helper used by every design. */
export const REVEAL_JS = `(function(){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});document.querySelectorAll('.rv').forEach(function(el){io.observe(el)})})();`;

export const faqList = (d: CountryData, cls = "faq") =>
  `<div class="${cls}">${d.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</div>`;

export function doc(ctx: Ctx, css: string, body: string, js = "") {
  const { d } = ctx;
  return `<!DOCTYPE html><html lang="${esc(d.lang)}" dir="${d.dir === "rtl" ? "rtl" : "ltr"}"><head>${ctx.head}<style>${css}</style></head><body>${body}<script>${SPLIT_JS}${REVEAL_JS}${js}</script></body></html>`;
}

/** Footer: every country (in its own language) and every comparison page. */
export function footer(ctx: Ctx, cls = "ft") {
  const { d } = ctx;
  return `<footer class="${cls}"><div class="ft-top"><a class="ft-brand" href="/">Ceyo</a><nav><a href="#uses">${esc(ui(d, "features", "Features"))}</a><a href="#pricing">${esc(ui(d, "pricing", "Pricing"))}</a><a href="#faq">${esc(ui(d, "faq", "FAQ"))}</a><a href="/compare">${esc(ui(d, "compare", "Compare"))}</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav></div>${ctx.links}<div class="ft-links"><h4>Listed on</h4><div><a href="https://toolpilot.ai" target="_blank" rel="noopener">Toolpilot</a><a href="https://www.aitoolzdir.com" target="_blank">AI Toolz Dir</a><a href="https://aihustle.tools" target="_blank" rel="noopener">AI Hustle</a></div></div><p class="ft-c">© 2026 Ceyo by Megsy · ${esc(ui(d, "rights", "All rights reserved"))}</p></footer>`;
}

const hexRgb = (h: string) => { const m = /^#?([0-9a-f]{6})$/i.exec((h || "").trim()); const n = m ? parseInt(m[1], 16) : 0x5b7cf0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const lum = (h: string) => { const [r, g, b] = hexRgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
/** Mixes two hex colours (t = share of b). */
export function mix(a: string, b: string, t: number) {
  const x = hexRgb(a), y = hexRgb(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
/** Most usable flag colour: skips near-white/near-black. */
export function flagAccent(d: CountryData, fallback = "#5b7cf0") {
  const ok = (d.flag || []).filter((c) => /^#?[0-9a-f]{6}$/i.test(c?.trim?.() ?? "") && lum(c) > 0.12 && lum(c) < 0.85);
  return { a: ok[0] ?? fallback, b: ok[1] ?? ok[0] ?? fallback };
}
