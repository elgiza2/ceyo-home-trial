/**
 * @doc Campaign attribution (UTM + ad click IDs), consent-gated.
 *
 * Chain: ceyo.si landing (SSR) → web app → signup → checkout → payment.
 * The landing page cannot store anything before consent, so serveLanding
 * echoes the sanitized parameters through its app links; the web app then
 * stores them here only after the visitor accepts optional tracking
 * (src/lib/analytics/consent.ts, Do-Not-Track always wins). Once stored,
 * a `.ceyo.si` cookie mirrors the record so ceyo.si and web.ceyo.si share
 * the same first/last touch instead of each origin starting blind.
 *
 * First-touch is written once and never overwritten; last-touch updates
 * only when a later landing actually carries campaign parameters, so an
 * organic return visit does not erase the campaign that brought the user.
 * Values are campaign labels / click ids only: anything email-shaped,
 * URL-shaped or over-long is dropped at capture, never stored.
 */
import { hasTrackingConsent } from "./consent";

export const ATTRIBUTION_PARAMS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "gclid",
  "fbclid",
  "ttclid",
  "msclkid",
] as const;

export type AttributionParam = (typeof ATTRIBUTION_PARAMS)[number];
export type AttributionTouch = Partial<Record<AttributionParam, string>> & {
  /** ISO timestamp of the landing that produced this touch. */
  at: string;
  /** Path only (no query), e.g. "/pricing". */
  landing_path: string;
};
export interface AttributionRecord {
  first: AttributionTouch;
  last: AttributionTouch;
}

export const ATTRIBUTION_STORAGE_KEY = "ceyo_attribution_v1";
export const ATTRIBUTION_COOKIE = "ceyo_attribution";
const COOKIE_MAX_AGE_S = 90 * 24 * 60 * 60;
const MAX_VALUE = 200;
/** Campaign labels and click ids: no spaces, no @, no URL punctuation. */
const SAFE_VALUE = /^[A-Za-z0-9][A-Za-z0-9._~%+-]{0,199}$/;

export function sanitizeAttributionValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v || v.length > MAX_VALUE || !SAFE_VALUE.test(v)) return null;
  return v;
}

/** Parse campaign parameters out of a query string / URLSearchParams. */
export function parseAttributionParams(
  search: string | URLSearchParams,
): Partial<Record<AttributionParam, string>> {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  const out: Partial<Record<AttributionParam, string>> = {};
  for (const key of ATTRIBUTION_PARAMS) {
    const clean = sanitizeAttributionValue(params.get(key));
    if (clean) out[key] = clean;
  }
  return out;
}

export function hasAttributionParams(
  params: Partial<Record<AttributionParam, string>>,
): boolean {
  return ATTRIBUTION_PARAMS.some((k) => params[k]);
}

/** Query-string fragment ("utm_source=x&gclid=y") for echoing through app
 * links before consent exists. Sanitized allowlist only; "" when empty. */
export function attributionQueryString(search: string | URLSearchParams): string {
  const params = parseAttributionParams(search);
  const qs = new URLSearchParams();
  for (const key of ATTRIBUTION_PARAMS) if (params[key]) qs.set(key, params[key] as string);
  return qs.toString();
}

function isTouch(v: unknown): v is AttributionTouch {
  if (!v || typeof v !== "object") return false;
  const t = v as Record<string, unknown>;
  return typeof t.at === "string" && typeof t.landing_path === "string";
}

/** Validate an untrusted stored record (localStorage/cookie/client body). */
export function sanitizeAttributionRecord(value: unknown): AttributionRecord | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const cleanTouch = (v: unknown): AttributionTouch | null => {
    if (!isTouch(v)) return null;
    const touch: AttributionTouch = {
      at: v.at.slice(0, 40),
      landing_path: v.landing_path.split(/[?#]/)[0].slice(0, 120) || "/",
    };
    for (const key of ATTRIBUTION_PARAMS) {
      const clean = sanitizeAttributionValue((v as Record<string, unknown>)[key]);
      if (clean) touch[key] = clean;
    }
    return hasAttributionParams(touch) ? touch : null;
  };
  const first = cleanTouch(raw.first);
  const last = cleanTouch(raw.last) ?? first;
  if (!first || !last) return null;
  return { first, last };
}

/** Merge a new landing into the record: first-touch immutable, last-touch
 * replaced only by a landing that carries campaign parameters. */
export function mergeAttribution(
  existing: AttributionRecord | null,
  incoming: Partial<Record<AttributionParam, string>>,
  landingPath: string,
  now: Date = new Date(),
): AttributionRecord | null {
  if (!hasAttributionParams(incoming)) return existing;
  const touch: AttributionTouch = {
    ...incoming,
    at: now.toISOString(),
    landing_path: (landingPath || "/").split(/[?#]/)[0].slice(0, 120) || "/",
  };
  if (!existing) return { first: touch, last: touch };
  return { first: existing.first, last: touch };
}

function readCookieRecord(): AttributionRecord | null {
  try {
    const match = document.cookie.match(
      new RegExp(`(?:^|; )${ATTRIBUTION_COOKIE}=([^;]*)`),
    );
    if (!match) return null;
    return sanitizeAttributionRecord(JSON.parse(decodeURIComponent(match[1])));
  } catch {
    return null;
  }
}

function writeCookieRecord(record: AttributionRecord): void {
  try {
    const host = location.hostname.toLowerCase();
    // Share across ceyo.si subdomains; on any other host (preview/local)
    // a host-only cookie is the most we may set.
    const domain = host === "ceyo.si" || host.endsWith(".ceyo.si") ? "; Domain=.ceyo.si" : "";
    const secure = location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      `${ATTRIBUTION_COOKIE}=${encodeURIComponent(JSON.stringify(record))}` +
      `; Path=/; Max-Age=${COOKIE_MAX_AGE_S}; SameSite=Lax${domain}${secure}`;
  } catch {
    /* storage unavailable: attribution is best-effort */
  }
}

/** Stored record, or null. Reads nothing and returns null without consent. */
export function readAttribution(): AttributionRecord | null {
  if (typeof window === "undefined" || !hasTrackingConsent()) return null;
  try {
    const raw = localStorage.getItem(ATTRIBUTION_STORAGE_KEY);
    if (raw) {
      const record = sanitizeAttributionRecord(JSON.parse(raw));
      if (record) return record;
    }
  } catch {
    /* fall through to the shared cookie */
  }
  return readCookieRecord();
}

/**
 * Capture campaign parameters from the current URL. No-op without tracking
 * consent (DNT included): callers re-run this when consent is granted, and
 * the parameters are still in the URL then because serveLanding echoes
 * them through the app links.
 */
export function captureAttribution(): AttributionRecord | null {
  if (typeof window === "undefined" || !hasTrackingConsent()) return null;
  const incoming = parseAttributionParams(location.search);
  const existing = readAttribution();
  const merged = mergeAttribution(existing, incoming, location.pathname);
  if (!merged) return null;
  if (merged !== existing) {
    try {
      localStorage.setItem(ATTRIBUTION_STORAGE_KEY, JSON.stringify(merged));
    } catch {
      /* cookie below still carries it across subdomains */
    }
    writeCookieRecord(merged);
  }
  return merged;
}

/** Forget the record (consent withdrawn). */
export function clearAttribution(): void {
  try {
    localStorage.removeItem(ATTRIBUTION_STORAGE_KEY);
  } catch {
    /* ignore */
  }
  try {
    const host = location.hostname.toLowerCase();
    const domain = host === "ceyo.si" || host.endsWith(".ceyo.si") ? "; Domain=.ceyo.si" : "";
    document.cookie = `${ATTRIBUTION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${domain}`;
  } catch {
    /* ignore */
  }
}

/**
 * Flat event properties for the observability layer: ft_* = first-touch,
 * lt_* = last-touch. Empty without consent or a stored record, so funnel
 * events simply carry no campaign dimensions instead of fake ones.
 */
export function attributionEventProps(): Record<string, string> {
  const record = readAttribution();
  if (!record) return {};
  const out: Record<string, string> = {};
  for (const key of ATTRIBUTION_PARAMS) {
    if (record.first[key]) out[`ft_${key}`] = record.first[key] as string;
    if (record.last[key]) out[`lt_${key}`] = record.last[key] as string;
  }
  out.ft_landing_path = record.first.landing_path;
  out.lt_landing_path = record.last.landing_path;
  return out;
}

/**
 * Inline capture script for the SSR landing page (no app bundle there).
 * Mirrors captureAttribution(): consent flag + DNT gate, same storage key,
 * same cookie, first-touch immutable. Keep the key/param strings in sync
 * with the constants above; attribution.test.ts pins them.
 */
export function attributionCaptureScript(): string {
  const params = JSON.stringify([...ATTRIBUTION_PARAMS]);
  return `<script>(function(){try{
if(navigator.doNotTrack==="1")return;
if(localStorage.getItem("megsy_cookies_accepted")!=="true"&&localStorage.getItem("ceyo_analytics_consent")!=="granted")return;
var KEYS=${params},q=new URLSearchParams(location.search),inc={},found=false;
for(var i=0;i<KEYS.length;i++){var v=(q.get(KEYS[i])||"").trim();if(/^[A-Za-z0-9][A-Za-z0-9._~%+\\-]{0,199}$/.test(v)){inc[KEYS[i]]=v;found=true;}}
if(!found)return;
var rec=null;try{rec=JSON.parse(localStorage.getItem("${ATTRIBUTION_STORAGE_KEY}")||"null");}catch(e){}
if(!rec||!rec.first){var m=document.cookie.match(/(?:^|; )${ATTRIBUTION_COOKIE}=([^;]*)/);if(m){try{rec=JSON.parse(decodeURIComponent(m[1]));}catch(e){rec=null;}}}
var touch=inc;touch.at=new Date().toISOString();touch.landing_path=location.pathname.slice(0,120)||"/";
var out=rec&&rec.first?{first:rec.first,last:touch}:{first:touch,last:touch};
try{localStorage.setItem("${ATTRIBUTION_STORAGE_KEY}",JSON.stringify(out));}catch(e){}
var h=location.hostname.toLowerCase(),dom=(h==="ceyo.si"||h.slice(-8)===".ceyo.si")?"; Domain=.ceyo.si":"";
document.cookie="${ATTRIBUTION_COOKIE}="+encodeURIComponent(JSON.stringify(out))+"; Path=/; Max-Age=${COOKIE_MAX_AGE_S}; SameSite=Lax"+dom+(location.protocol==="https:"?"; Secure":"");
}catch(e){}})()</script>`;
}

/**
 * Meta browser ids (_fbp/_fbc cookies the pixel sets after consent) for
 * the server Conversions API copy of Purchase/InitiateCheckout/
 * CompleteRegistration. Consent-gated like everything here: without
 * consent (or under DNT) this returns nulls and the caller must not
 * claim consent to the server. Format validation happens again
 * server-side (sanitizeMetaBrowserIds); this is only a shape filter so
 * junk cookies never leave the browser.
 */
export function readMetaBrowserIds(): { consent: boolean; fbp: string | null; fbc: string | null } {
  if (typeof window === "undefined" || !hasTrackingConsent()) {
    return { consent: false, fbp: null, fbc: null };
  }
  const cookie = (name: string) => {
    try {
      const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
      return m ? decodeURIComponent(m[1]) : null;
    } catch { return null; }
  };
  const fbp = cookie("_fbp");
  const fbc = cookie("_fbc");
  return {
    consent: true,
    fbp: fbp && /^fb\.1\.\d{10,16}\.\d{1,32}$/.test(fbp) ? fbp : null,
    fbc: fbc && /^fb\.1\.\d{10,16}\.[A-Za-z0-9._~%+-]{1,512}$/.test(fbc) ? fbc : null,
  };
}
