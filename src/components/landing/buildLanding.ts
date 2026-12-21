/** Builds the full Ceyo landing document (same design everywhere): main page, pricing and language/country pages. */
import template from "./ceyo-landing.html?raw";
import orbCss from "@/styles/agent.css?raw";
import skyPainting from "@/assets/landing/sky-painting.jpg";
import { LANDING_COPY } from "./landingContent";
import type { PageLang as LandingLang } from "./localePages";
import { EGYPT_PLAN_PRICES_EGP, PLAN_PRICES } from "@/lib/payments/plans";
import { LANG_NAMES, PAGE_LANGS, countryName, type Country } from "./localePages";
import { LANDING_I18N } from "./landingI18n";
import { COUNTRY_PROFILES } from "./countryProfiles";
import { footerPanels } from "@/components/countries/footerPanels";

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const orb = (color: string, size: number, state = "idle") => `<span class="o" data-c="${color}" data-s="${size}" data-st="${state}"></span>`;

export type LandingOptions = {
  lang: LandingLang;
  /** Builds a link into the web app for a path like /welcome (guest Start entry). */
  appLink: (path: string) => string;
  mode?: "home" | "pricing";
  country?: Country;
  /** SEO head for crawlable pages; omitted inside the app's preview frame. */
  seo?: { origin: string; path: string; alternates?: { hreflang: string; path: string }[] };
};

type Extra = Record<string, string>;
export const LANDING_EXTRA: Record<string, Extra> = {
  en: {
    plansTitle: "Plans for your next project",
    plansBody: "Free to start, no card. Paid plans give you more daily usage: Plus $20, Pro $60, Ultra $120 a month. Every paid plan includes Shodi Plus free — one account, both apps.",
    shodiIncluded: "Shodi Plus included free",
    note: "Prices in USD. Local currency and payment methods are shown at checkout. Every plan is also available yearly.",
    month: "/month", yearly: "or ${p}/year, billed annually", monthly: "Billed monthly",
    choose: "Start free", dailyTokens: "{n} tokens a day",
    pricingEyebrow: "Plans and free plan", pricingBody: "See everything Ceyo bots can do and pick a plan. Free to start, no card.",
    inCountry: "Ceyo in {c}",
    countryBody: "Personal AI bots for people and teams in {c}. Each bot has its own cloud computer, browses the web, writes code and keeps working while your phone is off.",
    title: "Ceyo — Personal AI Agents That Do Whole Projects", pricingTitle: "Ceyo Pricing — Plans and free plan",
    countryTitle: "Ceyo in {c} — Personal AI bots and agents",
    desc: "Ceyo personal bots work on complete projects with their own cloud computers, specialist teams, 1,000+ app connections and calls. Free to start, no card.",
    elsewhere: "Ceyo around the world", languages: "Languages", pricingMenu: "Pricing",
  },
  ar: {
    plansTitle: "باقات لمشروعك الجاي",
    plansBody: "ابدأ مجانًا من غير بطاقة. الباقات المدفوعة بتديك استخدام يومي أكبر: Plus بـ 20 دولار، وPro بـ 60 دولار، وUltra بـ 120 دولار في الشهر. وكل باقة مدفوعة تشمل شودى Plus مجانًا — حساب واحد للتطبيقين.",
    shodiIncluded: "يشمل شودى Plus مجانًا",
    note: "الأسعار بالدولار. العملة المحلية وطرق الدفع بتظهر وقت الدفع. كل الباقات متاحة كمان باشتراك سنوي.",
    month: "/شهريًا", yearly: "أو ${p} في السنة", monthly: "بيتجدد شهريًا",
    choose: "ابدأ مجانًا", dailyTokens: "{n} توكن في اليوم",
    pricingEyebrow: "الباقات والباقة المجانية", pricingBody: "اتعرف على كل اللي روبوتات Ceyo تقدر تعمله واختار باقتك. ابدأ مجانًا من غير بطاقة.",
    inCountry: "Ceyo في {c}",
    countryBody: "روبوتات ذكاء اصطناعي شخصية للأفراد والفرق في {c}. كل روبوت ليه كمبيوتر سحابي خاص، بيتصفح النت ويكتب كود ويكمل شغله حتى وموبايلك مقفول.",
    title: "Ceyo — روبوتاتك الشخصية ومجموعاتك", pricingTitle: "أسعار Ceyo — الباقات والباقة المجانية",
    countryTitle: "Ceyo في {c} — روبوتات ووكلاء ذكاء اصطناعي شخصية",
    desc: "روبوتات Ceyo الشخصية بتخلّص مشاريع كاملة بكمبيوتر سحابي لكل روبوت، وفرق متخصصة، وربط بأكتر من 1000 تطبيق ومكالمات. ابدأ مجانًا من غير بطاقة.",
    elsewhere: "Ceyo حول العالم", languages: "اللغات", pricingMenu: "الأسعار",
  },
};

const fill = (v: string, k: string, x: string | number) => v.split(`{${k}}`).join(String(x));

export function buildLandingHtml(o: LandingOptions): string {
  const { lang } = o;
  const t = LANDING_EXTRA[lang] ?? LANDING_I18N[lang]?.extra ?? LANDING_EXTRA.en;
  const ar = lang === "ar";
  const rtl = ar; const isEgypt = o.country?.code === "eg"; const egpFmt = (n: number) => n.toLocaleString("en-EG");
  const copy = LANDING_COPY[lang as "en" | "ar"] ?? LANDING_I18N[lang]?.copy ?? LANDING_COPY.en;
  const cname = o.country ? countryName(o.country, lang, LANDING_I18N[lang]?.countries) : "";
  const values: Record<string, string> = { ...copy.text, skyPainting, appUrl: o.appLink("/welcome") };
  if (o.country) { values.heroEyebrow = fill(t.inCountry, "c", cname); values.heroBody = fill(t.countryBody, "c", cname); }
  if (o.mode === "pricing") { values.heroEyebrow = ""; values.heroBody = t.pricingBody; }
  values.heroEyebrowTag = values.heroEyebrow ? `<p class="eyebrow">${esc(values.heroEyebrow)}</p>` : "";

  const pricing = (["plus", "pro", "ultra"] as const).map((tier) => {
    const p = isEgypt ? EGYPT_PLAN_PRICES_EGP[tier] : PLAN_PRICES[tier]; const priceLabel = isEgypt ? `${egpFmt(p.monthly ?? 0)} ${ar ? "جنيه" : "EGP"}` : `$${p.monthly}`; const yearlyLabel = isEgypt ? (ar ? `أو ${egpFmt(p.yearly ?? 0)} جنيه سنويًا (سعر 10 شهور)` : `or ${egpFmt(p.yearly ?? 0)} EGP/year (10 monthly payments)`) : p.yearly ? fill(t.yearly, "p", p.yearly) : t.monthly;
    const name = tier[0].toUpperCase() + tier.slice(1);
    const href = o.appLink(`/welcome?plan=${tier}&interval=monthly`);
    const shodi = (t as Extra).shodiIncluded ?? (ar ? "يشمل شودى Plus مجانًا" : "Shodi Plus included free");
    return `<article class="price-plan"><h3>${name}</h3><p class="price">${priceLabel}<span>${t.month}</span></p><p class="annual">${esc(yearlyLabel)}</p><p class="annual">${esc(shodi)}</p><a class="btn" href="${esc(href)}">${esc(t.choose)}</a></article>`;
  }).join("");
  const rows = copy.rows.map((r) => `<article class="story-row reveal"><h3>${orb(r.color, 34, "hello")}${esc(r.title)}</h3><div><p>${esc(r.body)}</p></div></article>`).join("");
  const colors = ["aurora", "ocean", "mint", "ember", "sun", "rose"];
  const faqList = isEgypt ? copy.faqs.map((f) => (/\$20|20 دولار/.test(f.a) ? { ...f, a: ar ? "الباقة المجانية بدون بطاقة. للمصريين بالجنيه: Plus 350 جنيه شهريًا (3,500 جنيه سنويًا)، Pro 1,050 جنيه شهريًا (10,500 جنيه سنويًا)، Ultra 2,100 جنيه شهريًا (21,000 جنيه سنويًا). السنوي بسعر 10 شهور، والدفع بالجنيه عبر كاشير." : "The free plan needs no card. Egypt pricing in EGP: Plus 350 EGP/month (3,500 EGP/year), Pro 1,050 EGP/month (10,500 EGP/year), Ultra 2,100 EGP/month (21,000 EGP/year). Yearly is 10 monthly payments, paid in EGP via Kashier." } : f)) : copy.faqs; const faqs = faqList.map((f, i) => `<details name="faq"><summary>${orb(colors[i % colors.length], 26)}<span class="q">${esc(f.q)}</span></summary><p>${esc(f.a)}</p></details>`).join("");

  let html = template
    .replace("Plans for your next project", esc(t.plansTitle))
    .replace("Free to start, no card. Paid plans give you more daily usage.", esc(isEgypt ? (ar ? "أسعار خاصة بالمصريين بالجنيه: Plus 350 جنيه شهريًا، Pro 1,050 جنيه، Ultra 2,100 جنيه — والسنوي بسعر 10 شهور." : "Egypt pricing in EGP: Plus 350 EGP/month, Pro 1,050 EGP, Ultra 2,100 EGP — yearly is 10 monthly payments.") : t.plansBody))
    .replace(/Prices in USD\. Available checkout methods[^<]*/, esc(isEgypt ? (ar ? "الأسعار بالجنيه المصري للمصريين. الدفع بالجنيه عبر كاشير (بطاقة أو محفظة أو فودافون كاش). السنوي بسعر 10 شهور: Plus 3,500 جنيه، Pro 10,500 جنيه، Ultra 21,000 جنيه." : "Prices in Egyptian pounds for Egypt. Pay in EGP via Kashier (card, wallet, or Vodafone Cash). Yearly is 10 monthly payments: Plus 3,500 EGP, Pro 10,500 EGP, Ultra 21,000 EGP.") : t.note))
    .replace('<a href="#pricing">Pricing</a>', `<a href="#pricing">${esc(t.pricingMenu)}</a>`);

  // Pricing page: plans come right after the hero.
  if (o.mode === "pricing") {
    const m = html.match(/<section class="section band" id="pricing">[\s\S]*?<\/section>\n?/);
    if (m) html = html.replace(m[0], "").replace('<section class="triptych"', `${m[0]}<section class="triptych"`); const egyptSec = `<section class="section" id="egypt-pricing"><div class="wrap reveal"><h2>${ar ? "أسعار المصريين بالجنيه" : "Egypt pricing in EGP"}</h2><p>${ar ? "للمصريين: Plus 350 جنيه شهريًا، Pro 1,050 جنيه شهريًا، Ultra 2,100 جنيه شهريًا. السنوي بسعر 10 شهور: 3,500 / 10,500 / 21,000 جنيه. الدفع بالجنيه عبر كاشير." : "For Egypt: Plus 350 EGP/month, Pro 1,050 EGP/month, Ultra 2,100 EGP/month. Yearly is 10 monthly payments: 3,500 / 10,500 / 21,000 EGP. Pay in EGP via Kashier."}</p><p><a href="/countries/egypt">${ar ? "صفحة مصر والأسعار بالجنيه" : "Egypt page with EGP pricing"}</a></p></div></section>`; html = html.replace('<section class="triptych"', `${egyptSec}<section class="triptych"`);
  }

  // Country page: landmark photo + local audience and use cases.
  const prof = o.country ? COUNTRY_PROFILES[o.country.code] : undefined;
  if (prof) {
    const L = ar ? prof.ar : prof.en;
    const h = ar ? `Ceyo لـ${L.who} في ${cname}` : `Ceyo for ${L.who.toLowerCase()} in ${cname}`;
    const uses = L.uses.map((u, i) => `<li>${orb(colors[i % colors.length], 26)}<span>${esc(u)}</span></li>`).join("");
    const sec = `<section class="section" id="local"><div class="wrap local-grid reveal"><figure class="local-photo"><img src="${esc(prof.img)}" alt="${esc(prof.place)}, ${esc(cname)}" width="1200" height="630" loading="eager"><figcaption>${esc(prof.place)} · ${esc(L.city)}</figcaption></figure><div><h2>${esc(h)}</h2><ul class="local-uses">${uses}</ul><a class="btn" href="${esc(o.appLink("/welcome"))}">${esc(values.startCta ?? "Start")}</a></div></div></section>`;
    html = html.replace('<section class="triptych"', `${sec}<section class="triptych"`);
  }

  // Crawlable links between every language and country page.
  if (o.seo) {
    const block = `<div class="f-links">${footerPanels({ labels: { world: ar ? "سيو حول العالم" : "SEO around the world", compare: ar ? "المقارنات" : "Comparisons", languages: t.languages }, langs: PAGE_LANGS.map((l) => ({ path: `/${l}${o.mode === "pricing" ? "/pricing" : ""}`, label: LANG_NAMES[l] })) })}</div>`;
    html = html.replace("</div>\n</footer>", `</div>\n${block}</footer>`).replace("</style>", ".f-links{position:relative;z-index:2;display:grid;gap:22px;padding:0 clamp(20px,5vw,64px) 40px}.f-links h3{font-size:13px;font-weight:500;opacity:.7;margin:0 0 10px;text-transform:uppercase;letter-spacing:.05em}.f-links div{display:flex;flex-wrap:wrap;gap:6px 18px}.f-links a{font-size:13px;opacity:.85}.f-links a:hover{opacity:1;text-decoration:underline}.local-grid{display:grid;gap:32px;align-items:center}@media(min-width:860px){.local-grid{grid-template-columns:1.1fr 1fr}}.local-photo{margin:0;border-radius:24px;overflow:hidden;background:var(--soft)}.local-photo img{width:100%;height:auto;display:block}.local-photo figcaption{padding:10px 14px;font-size:13px;color:var(--muted)}.local-uses{list-style:none;padding:0;margin:20px 0 24px;display:grid;gap:12px}.local-uses li{display:flex;gap:12px;align-items:center;font-size:17px}</style>");
  }

  html = html
    .replace("{{orbCss}}", `<style>${orbCss}</style>`)
    .replace("{{heroEyebrowTag}}", values.heroEyebrowTag)
    .replace("{{storyRows}}", rows).replace("{{pricingRows}}", pricing).replace("{{faqRows}}", faqs)
    .replace(/\{\{(\w+)\}\}/g, (_, k: string) => esc(values[k] ?? ""))
    .replace('<html lang="en">', `<html lang="${lang}" dir="${rtl ? "rtl" : "ltr"}">`)
    .replace("</head>", ar ? '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600&amp;display=swap"></head>' : "</head>");

  const title = o.country ? fill(t.countryTitle, "c", cname) : o.mode === "pricing" ? t.pricingTitle : t.title;
  const desc = o.country ? fill(t.countryBody, "c", cname) : o.mode === "pricing" ? t.pricingBody : t.desc;
  let head = `<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}">`;
  if (o.seo) {
    const abs = (p: string) => `${o.seo!.origin}${p}`;
    // Social image: the country landmark photo when there is one, otherwise the 1200x630 social image.
    const ogImage = prof ? abs(prof.img) : `${o.seo.origin}/og-image.jpg`;
    head += `<meta property="og:image" content="${esc(ogImage)}"><meta name="twitter:image" content="${esc(ogImage)}">`;
    head += `<link rel="canonical" href="${esc(abs(o.seo.path))}"><meta property="og:url" content="${esc(abs(o.seo.path))}">`;
    head += (o.seo.alternates || []).map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${esc(abs(a.path))}">`).join("");
    const ld = [
      { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "Ceyo", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android", inLanguage: lang, description: desc, areaServed: o.country?.en, offers: { "@type": "AggregateOffer", priceCurrency: isEgypt ? "EGP" : "USD", lowPrice: isEgypt ? EGYPT_PLAN_PRICES_EGP.plus.monthly : PLAN_PRICES.plus.monthly, highPrice: isEgypt ? EGYPT_PLAN_PRICES_EGP.ultra.monthly : PLAN_PRICES.ultra.monthly } },
      // The FAQ is already visible on the page (details elements above); mirror it as structured data.
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqList.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
      { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Ceyo", item: abs("/") }, { "@type": "ListItem", position: 2, name: title, item: abs(o.seo.path) }] },
    ];
    head += ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("");
  }
  return html.replace("<title>Ceyo</title>", head);
}
