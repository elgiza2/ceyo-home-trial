import { memo, useEffect, useState } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import type { Integration } from "@/lib/integrationsData";
import { brandIconFor } from "./brandIcons";

/** Integration icons (owner Dec 23 2026: broken + lag -> clean library).
 *  1) Local Simple Icons glyph (react-icons, bundled SVG path) — instant,
 *     zero network, never broken. Covers the popular catalogue.
 *  2) Otherwise ONE official-domain favicon (128px). No fallback chain:
 *     the old google->unavatar->simpleicons-CDN->composio->duckduckgo->
 *     favicon.ico probing meant up to 6 sequential requests per icon,
 *     grey Composio placeholders that "loaded", and scroll lag.
 *  3) Letter tile behind everything, shown if the favicon fails. */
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
const appSlugOf = (item: Integration) => (item.app || item.id || "").toLowerCase();

/** Favicon domain: curated override first (catalogue app_url can be the
 *  parent company — jira/confluence -> atlassian.com), otherwise the
 *  official website domain from the catalogue. Never guessed from name. */
export function integrationDomain(item: Integration): string | undefined {
  const raw = DOMAIN_OVERRIDES[appSlugOf(item)] || item.domain || "";
  const host = raw.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : undefined;
}

/** Remote sources, if any: empty when a local glyph exists (the common
 *  case), otherwise the provider logo first, then the catalogue-domain
 *  favicon as fallback. Junk logo URLs are rejected, never probed. */
export function logoSources(item: Integration): string[] {
  if (brandIconFor(item.app || item.id)) return [];
  const sources: string[] = [];
  const logoUrl = (item.logoUrl || "").trim();
  if (/^https:\/\/[^\s"'<>]+$/i.test(logoUrl)) sources.push(logoUrl);
  const domain = integrationDomain(item);
  if (domain) sources.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`);
  return [...new Set(sources)];
}
export function resolvedLogoSource(item: Integration): string | undefined {
  return logoSources(item)[0];
}
const prefetched = new Set<string>();
/** Warm the favicon cache for popular icons at idle (local glyphs need
 *  nothing). Max 6 at a time, one request per app. */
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


const BRAND_COLORS: Record<string, string> = {
  gmail: "#ea4335", googlecalendar: "#4285f4", googledrive: "#34a853", googlesheets: "#34a853",
  googledocs: "#4285f4", notion: "#111", slack: "#611f69", github: "#111", gitlab: "#fc6d26",
  whatsapp: "#25d366", telegram: "#26a5e4", discord: "#5865f2", instagram: "#e4405f",
  facebook: "#1877f2", youtube: "#ff0000", spotify: "#1db954", stripe: "#635bff",
  shopify: "#95bf47", figma: "#f24e1e", linear: "#5e6ad2", jira: "#0052cc",
  zoom: "#2d8cff", dropbox: "#0061ff", airtable: "#fc636b", hubspot: "#ff7a59",
  salesforce: "#00a1e0", mailchimp: "#ffe01b", supabase: "#3ecf8e", vercel: "#111",
  openai: "#111", anthropic: "#d97757", x: "#111", twitter: "#111", linkedin: "#0a66c2",
  twitch: "#9146ff", tiktok: "#111", paypal: "#003087", wordpress: "#21759b",
  zapier: "#ff4f00", todoist: "#e44332", asana: "#f06a6a", trello: "#0052cc",
};
export const IntegrationLogo = memo(function IntegrationLogo({ item, size = 40, priority = false }: { item: Integration; size?: number; priority?: boolean }) {
  const Glyph = brandIconFor(item.app || item.id);
  const sources = Glyph ? [] : logoSources(item);
  const [srcIdx, setSrcIdx] = useState(0);
  const src = sources[srcIdx];
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setLoaded(false); setSrcIdx(0); }, [item.app]);
  const showImg = !!src;
  const bleed = showImg; // square app-icon favicon fills the tile
  const advance = () => { setLoaded(false); setSrcIdx((i) => i + 1); };
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden"
      data-full-bleed={bleed || undefined}
      style={{ 
        width: size, height: size,
        background: "#fff",
        borderRadius: Math.round(size * 0.275),
        boxShadow: bleed ? "none" : "inset 0 0 0 1px rgba(0,0,0,.06)",
      }}
    >
      {!Glyph && !loaded && <span className="text-sm font-semibold" data-icon-placeholder style={{ color: "#111" }} aria-hidden="true">{item.name.slice(0, 1)}</span>}
      {Glyph && <Glyph size={Math.round(size * 0.58)} color={BRAND_COLORS[appSlugOf(item)] || "#111"} aria-hidden="true" data-brand-icon />}
      {showImg && (
        <img
          src={src}
          alt={item.name}
          width={size}
          height={size}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "low"}
          className="absolute"
          style={{ inset: 0, width: "100%", height: "100%", objectFit: "cover", background: "transparent", opacity: loaded ? 1 : 0 }}
          onLoad={(e) => {
            // Tiny placeholder favicons stretch blurry; keep the letter tile.
            if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth <= 16) { advance(); return; }
            setLoaded(true);
          }}
          onError={advance}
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
