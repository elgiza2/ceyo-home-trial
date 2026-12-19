import { memo, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import type { Integration } from "@/lib/integrationsData";

/** Ordered logo sources. The service's own domain is tried first because it
 *  always resolves; Simple Icons only has a subset of brands and every miss
 *  costs a visible 404 + logo flicker. */
/** Toolkits whose Composio logo is a tiny/placeholder/broken image (verified
 *  live Dec 11, 2026, ~/workspace/composio-verify/summary.md): skip it so the
 *  Simple Icons / favicon fallbacks win instead of a placeholder that loads. */
const PLACEHOLDER_LOGO_SLUGS = new Set([
  "fraudlabs_pro", "test_app", "humanitix", "stripe", "productboard", "addresszen", "aha", "ambee",
  "drop_to_cdn", "etincel_mcp", "filetopdf", "genderize", "genter", "get_transcribe",
  "glide_mcp", "goodapi_plant_trees", "ignav_flights", "ignav_flights_mcp", "moonclerk", "open_table",
  "outbound_dev", "ploid", "productboard_mcp", "productnow_mcp", "recraft_mcp", "shorten_rest",
  "spider", "spider_mcp", "stripe_mcp", "supermemory", "tiingo", "vibe_prospecting_mcp",
  // Visual audit Dec 12 2026: Composio serves its grey fallback-grid
  // placeholder (azure, lambdatest, zapier, evernote, anthropic + *_mcp
  // below) or the parent-company logo (jira/confluence = Atlassian "A")
  // for these — a placeholder "loads" fine, so without skipping it the
  // real-brand fallbacks never get a chance and the wrong icon sticks.
  "azure", "lambdatest", "zapier", "evernote", "anthropic", "jira", "confluence", "ebay",
  "aginera_mcp", "atlier_mcp", "bluemetal_mcp", "buzzsearch_mcp", "cdbx_mcp", "celesto_mcp",
  "commercializer_mcp", "contentmaschine_mcp", "fabeo_mcp", "krea_mcp", "paragraph_mcp", "salespeak_mcp",
]);

/** Simple Icons slug differs from the toolkit slug for these brands. */
const SIMPLE_ICON_ALIASES: Record<string, string> = {
  googlecalendar: "googlecalendar", googledrive: "googledrive", googlesheets: "googlesheets",
  googledocs: "googledocs", microsoft_teams: "microsoftteams", outlook: "microsoftoutlook",
  twitter: "x", monday: "mondaydotcom", google_analytics: "googleanalytics", google_ads: "googleads",
  meta_ads: "meta", azure: "microsoftazure", square: "square", open_table: "opentable", aws: "amazonwebservices", google_cloud: "googlecloud",
  postgres: "postgresql", perplexityai: "perplexity", make: "make", zoho: "zoho", vercel_mcp: "vercel", vercel_token_auth: "vercel",
};
/** Real domains for favicon fallback when the catalogue has none. */
const DOMAIN_OVERRIDES: Record<string, string> = {
  gmail: "gmail.com", googlecalendar: "calendar.google.com", googledrive: "drive.google.com",
  googlesheets: "sheets.google.com", googledocs: "docs.google.com", outlook: "outlook.com",
  slack: "slack.com", notion: "notion.so", microsoft_teams: "teams.microsoft.com", zoom: "zoom.us",
  dropbox: "dropbox.com", github: "github.com", gitlab: "gitlab.com", linear: "linear.app",
  jira: "jira.atlassian.com", confluence: "atlassian.com", lambdatest: "lambdatest.com", trello: "trello.com", asana: "asana.com", airtable: "airtable.com",
  figma: "figma.com", canva: "canva.com", instagram: "instagram.com", facebook: "facebook.com",
  twitter: "x.com", linkedin: "linkedin.com", youtube: "youtube.com", whatsapp: "whatsapp.com",
  telegram: "telegram.org", discord: "discord.com", spotify: "spotify.com", salesforce: "salesforce.com",
  hubspot: "hubspot.com", stripe: "stripe.com", shopify: "shopify.com", wordpress: "wordpress.com",
  mailchimp: "mailchimp.com", supabase: "supabase.com", vercel: "vercel.com", vercel_mcp: "vercel.com", vercel_token_auth: "vercel.com", openai: "openai.com",
  reddit: "reddit.com", twitch: "twitch.tv", tiktok: "tiktok.com", calendly: "calendly.com",
  zapier: "zapier.com", todoist: "todoist.com", zendesk: "zendesk.com", intercom: "intercom.com",
  twilio: "twilio.com", sendgrid: "sendgrid.com", firebase: "firebase.google.com", ebay: "ebay.com",
  productboard: "productboard.com", aha: "aha.io", tiingo: "tiingo.com", supermemory: "supermemory.ai",
  humanitix: "humanitix.com", open_table: "opentable.com", monday: "monday.com", freshdesk: "freshdesk.com",
  pipedrive: "pipedrive.com", amazon: "amazon.com", azure: "azure.microsoft.com", aws: "aws.amazon.com",
  postgres: "postgresql.org", fraudlabs_pro: "fraudlabspro.com", genderize: "genderize.io",
  moonclerk: "moonclerk.com", recraft_mcp: "recraft.ai", spider: "spider.cloud", spider_mcp: "spider.cloud",
  stripe_mcp: "stripe.com", productboard_mcp: "productboard.com", netlify: "netlify.com",
  anthropic: "anthropic.com", evernote: "evernote.com", etsy: "etsy.com",
  docker: "docker.com", kubernetes: "kubernetes.io", mysql: "mysql.com", redis: "redis.io",
  google_cloud: "cloud.google.com", square: "squareup.com", glide_mcp: "glideapps.com", addresszen: "addresszen.com",
};

/** Brands whose app icon carries its own filled background (Facebook blue,
 *  Instagram gradient, Spotify black…). These must fill the whole tile
 *  edge-to-edge — no white tile, no frame, no padding (owner Dec 12 02:29).
 *  Unknown apps are detected at runtime by corner-sampling the loaded logo
 *  (see probeFullBleed) and cached. */
const FULL_BLEED_SLUGS = new Set([
  "facebook", "instagram", "spotify", "whatsapp", "telegram", "discord", "youtube", "tiktok",
  "snapchat", "pinterest", "twitter", "reddit", "twitch", "threads", "messenger", "linkedin",
  "google_maps", "google_photos", "google_play", "chrome", "firefox", "opera", "brave", "edge",
  "netflix", "hulu", "disney_plus", "apple_music", "soundcloud", "vimeo", "dailymotion",
  "microsoft_teams", "skype", "viber", "signal", "line", "wechat", "kakao", "vk",
  "eight_sleep", "withings", "fitbit", "strava", "myfitnesspal", "headspace", "calm",
  "uber", "lyft", "airbnb", "booking_com", "expedia", "doordash", "ubereats", "deliveroo",
  "amazon", "etsy", "walmart", "target", "best_buy", "ikea", "nike", "adidas",
  "paypal", "venmo", "cash_app", "coinbase", "binance", "robinhood", "revolut", "wise",
  "dropbox", "box", "evernote", "todoist", "trello", "asana", "monday", "clickup", "miro",
  "figma", "canva", "adobe", "photoshop", "illustrator", "premiere_pro", "after_effects",
  "github", "gitlab", "docker", "kubernetes", "aws", "google_cloud", "firebase",
  "openai", "anthropic", "perplexityai", "hugging_face", "replicate", "elevenlabs", "vercel", "vercel_mcp", "vercel_token_auth",
  "salesforce", "hubspot", "zendesk", "intercom", "freshdesk", "pipedrive", "zoho",
  "shopify", "wordpress", "webflow", "wix", "squarespace", "mailchimp", "sendgrid", "twilio",
  "zoom", "calendly", "typeform", "zapier", "make", "airtable", "linear",
  "notion", "slack", "outlook", "microsoft_outlook", "onedrive", "sharepoint",
  "open_table", "opentable", "yelp", "tripadvisor", "duolingo", "quizlet", "coursera", "udemy",
  "steam", "epic_games", "playstation", "xbox", "nintendo", "roblox", "minecraft",
  "tiktok_ads", "snapchat_ads",
]);
const appSlugOf = (item: Integration) => (item.app || item.id || "").toLowerCase();
export const isFullBleedBrand = (item: Integration) => FULL_BLEED_SLUGS.has(appSlugOf(item));
/** Favicon services return the square app icon itself — always full-bleed. */
const isFaviconSource = (src: string) => /google\.com\/s2\/favicons|duckduckgo\.com\/ip3|unavatar\.io|\/favicon\.ico(?:\?|$)/.test(src);

/** Favicon domain for an app: curated override first (catalogue app_url can
 *  be the parent company — jira/confluence -> atlassian.com), otherwise the
 *  official website domain Composio reports for the toolkit (meta.app_url,
 *  threaded through as item.domain). Never guessed from the app name. */
export function integrationDomain(item: Integration): string | undefined {
  const raw = DOMAIN_OVERRIDES[appSlugOf(item)] || item.domain || "";
  const host = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : undefined;
}

export function logoSources(item: Integration): string[] {
  const appSlug = appSlugOf(item);
  const composio = item.logoUrl && !PLACEHOLDER_LOGO_SLUGS.has(appSlug) ? item.logoUrl : "";
  const slug = SIMPLE_ICON_ALIASES[appSlug] || (item.pipedreamSlug || item.app || item.id)
    .toLowerCase()
    .replace(/[_\s]+/g, "")
    .replace(/[^a-z0-9-]/g, "");
  const simple = slug ? `https://cdn.simpleicons.org/${slug}/white` : "";
  const domain = integrationDomain(item);
  const favicons = domain ? [
    // 128px: a 40px tile on a retina phone needs it; sz=64 looked blurry.
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`,
    `https://unavatar.io/${domain}?fallback=false`,
    `https://icons.duckduckgo.com/ip3/${domain}.ico`,
    // The site's own icon, straight from its official domain (last:
    // usually a tiny 16/32px .ico).
    `https://${domain}/favicon.ico`,
  ] : [];
  // Official domain icon first (128px, full-bleed app icon), then crisp
  // Simple Icons SVG (white glyph on the dark tile), Composio logo LAST:
  // logos.composio.dev serves a grey placeholder grid / low-res mark for
  // many toolkits that "loads" fine, so putting it first (Dec 19) meant
  // the real icon never got a chance — owner: icons terrible, again.
  const ordered = [...favicons.slice(0,2), simple, composio, ...favicons.slice(2)];
  return [...new Set(ordered.filter(Boolean))];
}

/** Remember which source worked per app so rows don't flicker through
 *  404s on every visit (module cache + localStorage). Writes are batched:
 *  one localStorage write per burst, not one per icon (scroll lag). */
const logoCache = new Map<string, string>();
const bleedCache = new Map<string, boolean>();
try {
  const saved = JSON.parse(localStorage.getItem("ceyo-logo-cache-v5") || "{}") as Record<string, string>;
  for (const [k, v] of Object.entries(saved)) logoCache.set(k, v);
  const bleed = JSON.parse(localStorage.getItem("ceyo-logo-bleed-v5") || "{}") as Record<string, boolean>;
  for (const [k, v] of Object.entries(bleed)) bleedCache.set(k, v);
} catch { /* private mode */ }
let persistTimer: ReturnType<typeof setTimeout> | null = null;
function persistLogoCaches() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      localStorage.setItem("ceyo-logo-cache-v5", JSON.stringify(Object.fromEntries([...logoCache].slice(-400))));
      localStorage.setItem("ceyo-logo-bleed-v5", JSON.stringify(Object.fromEntries([...bleedCache].slice(-400))));
    } catch { /* full */ }
  }, 800);
}
function rememberLogo(app: string, src: string) {
  if (logoCache.get(app) === src) return;
  logoCache.set(app, src);
  persistLogoCaches();
}
/** Sources that 404'd/too-small this session: never retry them for that app
 *  (sequential fallback probing was the main icon delay). */
const failedSources = new Map<string, Set<string>>();
function markFailed(app: string, src: string) {
  const set = failedSources.get(app) || new Set<string>();
  set.add(src); failedSources.set(app, set);
}
export function resolvedLogoSource(item: Integration): string | undefined {
  const all = logoSources(item);
  const cached = logoCache.get(item.app);
  const ordered = cached && all.includes(cached) ? [cached, ...all.filter((x) => x !== cached)] : all;
  const failed = failedSources.get(item.app);
  return ordered.find((x) => !failed?.has(x));
}
const prefetched = new Set<string>();
/** Warm browser cache for popular/visible icons at idle, max 6 at a time,
 *  using the exact source the row will render (cached winner first). */
export function prefetchIntegrationIcons(items: Integration[], limit = 24) {
  if (typeof window === "undefined") return;
  const queue = items.slice(0, limit).map(resolvedLogoSource).filter((src): src is string => !!src && !prefetched.has(src));
  queue.forEach((src) => prefetched.add(src));
  let i = 0;
  const pump = () => {
    for (let n = 0; n < 6 && i < queue.length; n++, i++) {
      const img = new Image(); img.decoding = "async"; img.src = queue[i];
    }
    if (i < queue.length) setTimeout(pump, 120);
  };
  if ("requestIdleCallback" in window) (window as any).requestIdleCallback(pump, { timeout: 800 });
  else setTimeout(pump, 60);
}

export const IntegrationLogo = memo(function IntegrationLogo({ item, size = 40, priority = false }: { item: Integration; size?: number; priority?: boolean }) {
  const sources = useMemo(() => {
    const all = logoSources(item);
    const cached = logoCache.get(item.app);
    const ordered = cached && all.includes(cached) ? [cached, ...all.filter((s) => s !== cached)] : all;
    const failed = failedSources.get(item.app);
    return ordered.filter((s) => !failed?.has(s));
  }, [item]);
  const [idx, setIdx] = useState(0);
  // A previously-resolved source is in the browser cache: show it at once
  // instead of opacity:0 until onLoad — icons vanished on back-navigation
  // when remounted rows waited for a load event that lazy-loading deferred
  // (owner Dec 12 02:53).
  const [loaded, setLoaded] = useState(() => !!logoCache.get(item.app));
  // Row reuse / catalogue swap can hand this component a different app:
  // a stale fallback index past the new source list left a letter tile.
  useEffect(() => { setIdx(0); setLoaded(!!logoCache.get(item.app)); }, [item.app]);
  const src = sources[idx];
  const showLetter = !src || !loaded;
  // Full-bleed only for square app-icon sources; an official glyph logo
  // stretched cover-cropped looks broken, so it sits contained on white.
  const bleed = !!src && (isFaviconSource(src) || bleedCache.get(item.app) === true);

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden"
      data-full-bleed={bleed || undefined}
      style={{
        width: size, height: size,
        background: bleed ? "transparent" : src ? "#17171a" : `hsl(${[...item.app].reduce((a, c) => a + c.charCodeAt(0), 0) % 360} 45% 42%)`,
        borderRadius: Math.round(size * 0.28),
        boxShadow: bleed ? "none" : "inset 0 0 0 1px rgba(0,0,0,.06)",
      }}
    >
      {showLetter && <span className="text-sm font-semibold" data-icon-placeholder style={{ color: "#fff" }} aria-hidden="true">{item.name.slice(0, 1)}</span>}
      {src && (
        <img
          src={src}
          alt={item.name}
          width={size}
          height={size}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "low"}
          className="absolute"
          style={bleed
            ? { inset: 0, width: "100%", height: "100%", objectFit: "cover", background: "transparent", opacity: loaded ? 1 : 0 }
            : { width: size * 0.78, height: size * 0.78, objectFit: "contain", background: "transparent", opacity: loaded ? 1 : 0 }}
          onLoad={(e) => {
            // Tiny placeholder images "load" fine; reject them so the
            // next fallback (real brand mark) gets its chance.
            const img = e.currentTarget;
            // Tiny placeholders "load" fine; so do 16-32px favicons, which
            // stretch blurry across the full-bleed tile (WhatsApp 23px,
            // Zoom/GitHub/Dropbox 32px — visual audit Dec 12). Reject both
            // so the crisp catalogue SVG fallback gets its chance.
            const tooSmall = img.naturalWidth > 0 && (img.naturalWidth <= 16 || (isFaviconSource(src) && img.naturalWidth <= 32));
            if (tooSmall && idx < sources.length - 1) { markFailed(item.app, src);
              // Skip the other favicon mirrors too — same tiny image.
              const next = isFaviconSource(src) ? sources.findIndex((x, i) => i > idx && !isFaviconSource(x)) : idx + 1;
              setIdx(next > idx ? next : idx + 1); return;
            }
            setLoaded(true); rememberLogo(item.app, src);
            // No runtime corner-probe: it re-downloaded every unknown icon
            // and ran canvas work during scroll (lag). Known full-bleed
            // brands + favicon sources cover the filled-tile cases.
          }}
          onError={() => { markFailed(item.app, src); setLoaded(false); setIdx((i) => i + 1); }}
        />
      )}
    </span>
  );
});

interface RowProps {
  item: Integration;
  connected: boolean;
  busy: boolean;
  onOpen: () => void;
}

/** Flat connector row — no card, sits directly on the sheet surface. */
export default function IntegrationRow({ item, connected, busy, onOpen }: RowProps) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-integration-row
      className="group flex w-full items-center gap-3 rounded-[14px] border border-transparent px-2.5 py-2.5 text-start transition-[background-color,border-color,transform] duration-150 hover:border-foreground/[0.06] hover:bg-foreground/[0.045] active:scale-[0.99] active:bg-foreground/[0.07]"
      style={{ minHeight: 60 }}
      aria-label={item.name}
    >
      <IntegrationLogo item={item} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14.5px] font-semibold text-foreground">
          {item.name}
        </span>
        <span className="mt-0.5 block truncate text-[11.5px] leading-[1.5] text-foreground/65">
          {item.description}
        </span>
      </span>
      <span className="shrink-0 text-foreground/65">
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : connected ? (
          <Check style={{ width: 18, height: 18 }} className="text-primary" />
        ) : (
          <ChevronRight className="h-[18px] w-[18px] opacity-50 transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
        )}
      </span>
    </button>
  );
}
