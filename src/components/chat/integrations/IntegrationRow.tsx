import { memo } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import type { Integration } from "@/lib/integrationsData";
import { brandIconFor } from "./brandIcons";

/** Integration icons — ONE clean library only (owner Dec 29 2026:
 *  icons were ugly and came from several libraries). Every tile is the
 *  same white rounded square with a Simple Icons glyph (react-icons/si,
 *  bundled SVG, zero network, never broken) in its brand color. Apps
 *  Simple Icons does not carry get the same tile with a clean initial
 *  letter — no favicons, no provider logos, no mixed sources. */
const appSlugOf = (item: Integration) => (item.app || item.id || "").toLowerCase();

const BRAND_COLORS: Record<string, string> = {
  gmail: "#ea4335", googlecalendar: "#4285f4", googledrive: "#34a853", googlesheets: "#34a853",
  googledocs: "#4285f4", notion: "#111", slack: "#611f69", github: "#111", gitlab: "#fc6d26",
  whatsapp: "#25d366", whatsapp_business: "#25d366", telegram: "#26a5e4", discord: "#5865f2", instagram: "#e4405f",
  instagram_business: "#e4405f", facebook: "#1877f2", facebook_pages: "#1877f2", youtube: "#ff0000",
  youtube_data_api: "#ff0000", spotify: "#1db954", stripe: "#635bff",
  shopify: "#95bf47", shopify_developer_app: "#95bf47", figma: "#f24e1e", linear: "#5e6ad2", jira: "#0052cc",
  zoom: "#2d8cff", dropbox: "#0061ff", airtable: "#fc636b", hubspot: "#ff7a59",
  salesforce: "#00a1e0", mailchimp: "#c9a227", supabase: "#3ecf8e", vercel: "#111",
  openai: "#111", anthropic: "#d97757", x: "#111", twitter: "#111", linkedin: "#0a66c2",
  twitch: "#9146ff", tiktok: "#111", paypal: "#003087", wordpress: "#21759b",
  zapier: "#ff4f00", todoist: "#e44332", asana: "#f06a6a", trello: "#0052cc",
};
export const IntegrationLogo = memo(function IntegrationLogo({ item, size = 40 }: { item: Integration; size?: number; priority?: boolean }) {
  const Glyph = brandIconFor(item.app || item.id);
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden"
      style={{
        width: size, height: size,
        background: "#fff",
        borderRadius: Math.round(size * 0.275),
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,.06)",
      }}
    >
      {Glyph
        ? <Glyph size={Math.round(size * 0.56)} color={BRAND_COLORS[appSlugOf(item)] || "#111"} aria-hidden="true" data-brand-icon />
        : <span className="font-semibold" data-icon-placeholder style={{ color: "#111", fontSize: Math.round(size * 0.42) }} aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span>}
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
