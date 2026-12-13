/**
 * Deterministic quality repairs for bot-generated pages and documents.
 *
 * The model writes the HTML/markdown, so prompt rules alone kept producing
 * three defects: a "Book" CTA on product (coffee) landing pages, raw/broken
 * email links (`href="hello@shop.com"`, `href="emails"`, unencoded mailto
 * subjects), and thin, unresponsive pages. Everything here runs server-side
 * before publish_website / save_file persist the output, so the fixes hold
 * even when the model ignores the prompt. Pure string work — no DOM, no I/O.
 */

/** Shared instruction for the agent prompt and the publish_website tool. */
export const LANDING_PAGE_QUALITY_PROMPT =
  "Generated page quality bar (landing/store/product pages): never ship a basic page. Build a complete, polished, responsive page with: a hero (clear headline, one-line benefit, primary CTA, real image), a features/benefits section (3+ concrete items), pricing/offers when anything is sold, testimonials or an FAQ, a final CTA, and a footer with contact details. Polished CSS: CSS variables for the palette, generous spacing, a real type scale, cards with subtle shadows/borders, hover/press states, a mobile layout that stacks cleanly (viewport meta + media queries), and dir=\"rtl\" with an Arabic font for Arabic pages. CTA label must match intent: buying a product = \"Buy\"/\"Buy now\" (اشتري/اشتري الآن) or \"Order now\" (اطلب الآن) — NEVER \"Book\"/احجز for a product; \"Book\"/احجز is only for hotels, rooms, tables, flights and appointments. Email links must be a properly encoded mailto: link (mailto:hello@example.com?subject=Hello%20there) or plain text — never a raw address as href, never href=\"emails\", never spaces inside a URL; validate every link (https://, https://wa.me/<digits only>, tel:+<digits>, #section) before publishing. No lorem ipsum, no placeholder prices/links, no invented testimonials presented as real.";

export type PageIntent = "purchase" | "booking" | "other";

const BOOKING_SIGNALS =
  /\b(hotel|resort|hostel|motel|room|suite|stay|check[- ]?in|check[- ]?out|appointment|clinic|dentist|doctor|salon|barber|spa|reservation|reserve a table|flight|tour|nights?)\b|فندق|منتجع|غرفة|غرف|موعد|عيادة|صالون|إقامة|ليلة|حجز طاولة|رحلة طيران/i;
const PURCHASE_SIGNALS =
  /\b(coffee|product|shop|store|buy|cart|checkout|order now|shipping|delivery|discount|offer|bundle|beans|price|sale|add to)\b|قهوة|منتج|متجر|شراء|اشتري|اطلب|توصيل|شحن|خصم|عرض|سعر|باقة/i;

function countSignals(text: string, re: RegExp): number {
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  return (text.match(new RegExp(re.source, flags)) ?? []).length;
}

/**
 * Purchase vs booking intent from the page's own words. A clear winner is
 * required (margin of 2) so a hotel shop or a café with table bookings is
 * left alone instead of having its CTA flipped wrongly.
 */
export function detectPageIntent(text: string): PageIntent {
  const booking = countSignals(text, BOOKING_SIGNALS);
  const purchase = countSignals(text, PURCHASE_SIGNALS);
  if (purchase >= 2 && purchase - booking >= 2) return "purchase";
  if (booking >= 2 && booking - purchase >= 2) return "booking";
  // A single unmistakable signal with nothing on the other side still counts
  // (e.g. a short coffee page whose only signal word is "coffee").
  if (purchase >= 1 && booking === 0) return "purchase";
  if (booking >= 1 && purchase === 0) return "booking";
  return "other";
}

const stripTags = (html: string) =>
  html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

const isArabic = (text: string) => /[\u0600-\u06FF]/.test(text);

// Bare CTA labels only — "Book a table" / "Buy the beans" already say what
// they do and are never rewritten.
const BOOK_LABELS = /^(book|book now|book today|reserve|reserve now|احجز|احجز الآن|احجز الان|الحجز)$/i;
const BUY_LABELS = /^(buy|buy now|buy today|purchase|purchase now|اشتري|اشتري الآن|اشتري الان|اشترِ|اشترِ الآن|الشراء)$/i;

/** Rewrite bare Book/Buy CTA labels so they match the page intent. */
export function fixCtaLabels(html: string, title = ""): { html: string; intent: PageIntent; changed: boolean } {
  const text = `${title} ${stripTags(html)}`;
  const intent = detectPageIntent(text);
  if (intent === "other") return { html, intent, changed: false };
  const wrong = intent === "purchase" ? BOOK_LABELS : BUY_LABELS;
  // Replacement language follows the label itself, so an Arabic <title> on an
  // English page (or vice versa) never flips the CTA language.
  const replacement = (label: string) => {
    const arabic = isArabic(label);
    const now = /now|today|الآن|الان/i.test(label);
    if (intent === "purchase") return arabic ? (now ? "اشتري الآن" : "اشتري") : now ? "Buy now" : "Buy";
    return arabic ? (now ? "احجز الآن" : "احجز") : now ? "Book now" : "Book";
  };
  let changed = false;
  // <a>/<button> labels, preserving any nested markup around the text.
  let out = html.replace(/<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (whole, tag: string, attrs: string, inner: string) => {
    const label = stripTags(inner);
    if (!wrong.test(label)) return whole;
    changed = true;
    const next = replacement(label);
    const newInner = inner.includes(label) ? inner.replace(label, next) : next;
    return `<${tag}${attrs}>${newInner}</${tag}>`;
  });
  // <input type="submit" value="Book">
  out = out.replace(/<input\b[^>]*>/gi, (whole) => {
    const m = /\bvalue\s*=\s*(["'])(.*?)\1/i.exec(whole);
    if (!m || !wrong.test(m[2].trim())) return whole;
    changed = true;
    return whole.replace(m[0], `value=${m[1]}${replacement(m[2].trim())}${m[1]}`);
  });
  return { html: out, intent, changed };
}

const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
export const isValidEmail = (value: string) => EMAIL_RE.test(value.trim());

/** Properly encoded mailto: href for an address (+ optional subject/body). */
export function mailtoHref(email: string, params = ""): string | null {
  const address = email.replace(/\s+/g, "");
  if (!isValidEmail(address)) return null;
  if (!params) return `mailto:${address}`;
  const pairs: string[] = [];
  for (const part of params.split("&")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    const key = part.slice(0, eq).trim().toLowerCase();
    if (!/^(subject|body|cc|bcc)$/.test(key)) continue;
    let value = part.slice(eq + 1).trim();
    try { value = decodeURIComponent(value); } catch { /* keep raw, encode below */ }
    if (value) pairs.push(`${key}=${encodeURIComponent(value)}`);
  }
  return pairs.length ? `mailto:${address}?${pairs.join("&")}` : `mailto:${address}`;
}

/**
 * Repair one link target. Returns the fixed href, or null when the target is
 * broken/unsafe and the link should be unwrapped to plain text.
 * `label` is the visible text, used to recover an address from href="emails".
 */
export function fixLinkTarget(rawTarget: string, label = ""): string | null {
  const target = rawTarget.replace(/&amp;/gi, "&").trim();
  if (!target) return isValidEmail(label) ? mailtoHref(label) : null;
  if (/^(javascript|vbscript|data\s*:\s*text\/html)/i.test(target)) return null;
  if (target.startsWith("#")) return target.replace(/\s+/g, "-");

  // Email-shaped targets, with or without a (possibly wrong) scheme:
  // hello@shop.com, mailto: hello@shop.com?subject=Hi there, email:hello@…,
  // emails:hello@…, https://hello@shop.com
  const emailish = /^(?:mailto|mails?|emails?|https?):?\s*\/?\/?\s*([^\s?#]+@[^\s?#]+)(\?[\s\S]*)?$/i.exec(target)
    ?? /^([^\s?#]+@[^\s?#]+)(\?[\s\S]*)?$/.exec(target);
  if (emailish && (target.includes("@") || /^(mailto|mails?|emails?)/i.test(target))) {
    return mailtoHref(emailish[1], (emailish[2] ?? "").replace(/^\?/, ""));
  }
  // href="emails" / "email" / "mailto:" with the address as the label, or not.
  if (/^(mailto|mails?|emails?):?\/?$/i.test(target)) {
    return isValidEmail(label) ? mailtoHref(label) : null;
  }
  if (/^tel:/i.test(target)) {
    const number = target.slice(4).replace(/[^\d+]/g, "");
    return number.replace(/\D/g, "").length >= 5 ? `tel:${number}` : null;
  }
  // WhatsApp links must be digits only: wa.me/+20 100 123 4567 → wa.me/201001234567
  const wa = /^https?:\/\/wa\.me\/([+\d][\d\s().-]*)$/i.exec(target);
  if (wa) {
    const digits = wa[1].replace(/\D/g, "");
    return digits.length >= 7 ? `https://wa.me/${digits}` : null;
  }
  if (/^https?:\/\//i.test(target)) {
    try {
      const url = new URL(target.replace(/\s+/g, "%20"));
      return url.hostname.includes(".") ? url.toString() : null;
    } catch {
      return null;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(target)) return null; // unknown scheme
  // Relative path / in-page file: keep, but never with raw spaces.
  return target.replace(/\s+/g, "%20");
}

const escapeAttr = (value: string) => value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/** Fix every anchor href in generated HTML; broken links become plain text. */
export function fixHtmlLinks(html: string): { html: string; changed: boolean } {
  let changed = false;
  const out = html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (whole, attrs: string, inner: string) => {
    const m = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(attrs);
    if (!m) return whole;
    const raw = m[1] ?? m[2] ?? m[3] ?? "";
    const fixed = fixLinkTarget(raw, stripTags(inner));
    if (fixed === null) {
      changed = true;
      return inner; // plain text, never a broken link
    }
    if (fixed === raw.replace(/&amp;/gi, "&")) return whole;
    changed = true;
    return `<a${attrs.replace(m[0], `href="${escapeAttr(fixed)}"`)}>${inner}</a>`;
  });
  return { html: out, changed };
}

/**
 * Fix links in generated documents: HTML anchors plus markdown links
 * ([label](hello@shop.com) → [label](mailto:hello@shop.com), broken targets
 * unwrapped to their label). Plain-text email addresses stay plain text.
 */
export function fixDocumentLinks(content: string): { content: string; changed: boolean } {
  const htmlFixed = fixHtmlLinks(content);
  let changed = htmlFixed.changed;
  const out = htmlFixed.html.replace(/\[([^\]]+)\]\(\s*<?([^)\s>][^)]*?)>?\s*\)/g, (whole, label: string, target: string) => {
    if (/^https?:\/\/[^\s)]+$/i.test(target) && !target.includes("@")) return whole;
    const fixed = fixLinkTarget(target.trim(), label.trim());
    if (fixed === null) {
      changed = true;
      return label;
    }
    if (fixed === target.trim()) return whole;
    changed = true;
    return `[${label}](${fixed})`;
  });
  return { content: out, changed };
}

/** Which landing-page sections a generated page is missing. */
export function assessPageQuality(html: string): { missing: string[] } {
  const text = stripTags(html).toLowerCase();
  const missing: string[] = [];
  if (!/<h1[\s>]/i.test(html)) missing.push("hero headline");
  if (!/(features|benefits|why (choose|us)|المميزات|لماذا)/i.test(text) && (html.match(/<h[23][\s>]/gi) ?? []).length < 3)
    missing.push("features/benefits section");
  if (!/(\$|€|£|egp|جنيه|ر\.س|pricing|prices?|الأسعار|السعر)/i.test(text)) missing.push("pricing/offers");
  if (!/(testimonial|reviews?|faq|frequently asked|آراء|الأسئلة الشائعة|الأسئلة)/i.test(text))
    missing.push("testimonials or FAQ");
  if (!/<footer[\s>]/i.test(html)) missing.push("footer");
  if (!/name=["']viewport["']/i.test(html)) missing.push("responsive viewport");
  const styleBytes = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].reduce((n, m) => n + m[1].length, 0);
  if (styleBytes < 600 || !/@media/i.test(html)) missing.push("polished responsive CSS");
  return { missing };
}

// Low-specificity (:where) base layer: lifts thin pages (responsive type,
// spacing, cards, buttons, stacking) without overriding the page's own CSS.
const POLISH_CSS = `<style data-ceyo-polish>
:where(*){box-sizing:border-box}
:where(body){margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"IBM Plex Sans Arabic",Tajawal,Arial,sans-serif;line-height:1.6;color:#1c1917;background:#fff;-webkit-font-smoothing:antialiased}
:where(img,video){max-width:100%;height:auto;display:block;border-radius:16px}
:where(section,header,footer,main){padding:clamp(2rem,6vw,4.5rem) clamp(1rem,5vw,3rem)}
:where(section,main,footer)>:where(div){max-width:1120px;margin-inline:auto}
:where(h1){font-size:clamp(2rem,6vw,3.75rem);line-height:1.12;letter-spacing:-.02em;margin:0 0 1rem}
:where(h2){font-size:clamp(1.5rem,4vw,2.25rem);line-height:1.2;margin:0 0 .75rem}
:where(p){max-width:65ch}
:where(a,button){transition:transform .18s ease,box-shadow .18s ease,opacity .18s ease}
:where(a,button):hover{transform:translateY(-1px)}
:where(a,button):focus-visible{outline:3px solid currentColor;outline-offset:3px}
:where(footer){border-top:1px solid rgba(0,0,0,.08);font-size:.95rem;opacity:.92}
@media (max-width:640px){:where(h1){font-size:2rem}:where(section,header,footer,main){padding:2rem 1rem}}
@media (prefers-reduced-motion:reduce){:where(a,button){transition:none}:where(a,button):hover{transform:none}}
</style>`;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type PolishedPage = { html: string; intent: PageIntent; fixes: string[]; missing: string[] };

/**
 * Full pre-publish repair: CTA intent, email/broken links, document shell
 * (doctype/charset/viewport/title/lang/dir), a polished responsive base
 * stylesheet for thin pages, and a footer scaffold when none exists.
 * `missing` reports sections only the model can write (pricing, FAQ, …) so
 * the caller can ask for one improved republish instead of inventing copy.
 */
export function polishGeneratedPage(rawHtml: string, title = ""): PolishedPage {
  const fixes: string[] = [];
  let html = rawHtml.trim();

  const cta = fixCtaLabels(html, title);
  html = cta.html;
  if (cta.changed) fixes.push(`cta-${cta.intent}`);
  const links = fixHtmlLinks(html);
  html = links.html;
  if (links.changed) fixes.push("links");

  const visible = stripTags(html);
  const arabicChars = (visible.match(/[\u0600-\u06FF]/g) ?? []).length;
  const latinChars = (visible.match(/[A-Za-z]/g) ?? []).length;
  const arabic = arabicChars > latinChars;
  if (!/^<!doctype html>/i.test(html)) { html = `<!doctype html>\n${html}`; fixes.push("doctype"); }
  if (!/<html[\s>]/i.test(html)) {
    html = html.replace(/^(<!doctype html>\s*)/i, `$1<html lang="${arabic ? "ar" : "en"}"${arabic ? ' dir="rtl"' : ""}>\n`);
    if (!/<\/html>/i.test(html)) html += "\n</html>";
    fixes.push("html-shell");
  } else if (arabic && !/<html[^>]*\bdir=/i.test(html)) {
    html = html.replace(/<html\b([^>]*)>/i, (_m, attrs: string) =>
      `<html${/\blang=/i.test(attrs) ? attrs : `${attrs} lang="ar"`} dir="rtl">`);
    fixes.push("rtl");
  }
  if (!/<head[\s>]/i.test(html)) {
    html = html.replace(/(<html[^>]*>)/i, `$1\n<head></head>`);
    fixes.push("head");
  }
  const headBits: string[] = [];
  if (!/charset=/i.test(html)) headBits.push('<meta charset="utf-8">');
  if (!/name=["']viewport["']/i.test(html))
    headBits.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  if (!/<title[\s>]/i.test(html) && title.trim()) headBits.push(`<title>${escapeHtml(title.trim())}</title>`);
  const styleBytes = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].reduce((n, m) => n + m[1].length, 0);
  if (styleBytes < 600 || !/@media/i.test(html)) { headBits.push(POLISH_CSS); fixes.push("polish-css"); }
  if (headBits.length) {
    html = html.replace(/(<head[^>]*>)/i, `$1\n${headBits.join("\n")}`);
    if (headBits.some((b) => b.startsWith("<meta"))) fixes.push("meta");
  }
  if (!/<body[\s>]/i.test(html)) {
    html = html.replace(/(<\/head>)/i, "$1\n<body>").replace(/(<\/html>)/i, "</body>\n$1");
    fixes.push("body");
  }
  if (!/<footer[\s>]/i.test(html) && title.trim()) {
    const footer = `<footer data-ceyo-footer><div><strong>${escapeHtml(title.trim())}</strong></div></footer>`;
    html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, `${footer}\n</body>`) : `${html}\n${footer}`;
    fixes.push("footer");
  }
  return { html, intent: cta.intent, fixes, missing: assessPageQuality(html).missing };
}
