import { memo, useState } from "react";
import { Check, ChevronRight, Loader2 } from "lucide-react";
import type { Integration } from "@/lib/integrationsData";
import { brandColorFor, brandIconFor } from "./brandIcons";

/** Integration icons — ONE clean library only (owner Dec 29 2026:
 *  icons were ugly and came from several libraries, then still looked
 *  broken: most glyphs rendered black and letter tiles were plain).
 *  Every tile is the same rounded square: a Simple Icons glyph
 *  (react-icons/si, bundled SVG, zero network, never broken) in its
 *  brand color on white. Apps Simple Icons does not carry (Slack,
 *  LinkedIn, Microsoft…) get the same tile in their brand color with
 *  a white initial — one system, no favicons, no provider logos, no
 *  mixed sources. Long-tail apps without a known brand color get a
 *  stable color from the same palette, never a bare black letter. */
const LETTER_PALETTE = [
  "#2563eb", "#7c3aed", "#db2777", "#ea580c", "#059669",
  "#0891b2", "#4f46e5", "#c026d3", "#65a30d", "#dc2626",
];
const letterColorOf = (item: Integration) => {
  const known = brandColorFor(item.app || item.id);
  if (known) return known;
  const seed = (item.app || item.id || item.name || "")
    .split("").reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return LETTER_PALETTE[seed % LETTER_PALETTE.length];
};

export const IntegrationLogo = memo(function IntegrationLogo({ item, size = 40 }: { item: Integration; size?: number; priority?: boolean }) {
  const Glyph = brandIconFor(item.app || item.id);
  const color = brandColorFor(item.app || item.id) || "#111111";
  // Apps the one icon library does not carry (Slack, LinkedIn, Microsoft…)
  // use their real Composio toolkit logo — same tile, every app has an
  // icon, letter only if that logo itself fails to load.
  const [logoFailed, setLogoFailed] = useState(false);
  const logoUrl = !Glyph && !logoFailed ? item.logoUrl : undefined;
  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden"
      style={{
        width: size, height: size,
        background: Glyph || logoUrl ? "#fff" : letterColorOf(item),
        borderRadius: Math.round(size * 0.275),
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,.06)",
      }}
    >
      {Glyph
        ? <Glyph size={Math.round(size * 0.56)} color={color} aria-hidden="true" data-brand-icon />
        : logoUrl
        ? <img src={logoUrl} alt="" aria-hidden="true" data-brand-icon loading="lazy" onError={() => setLogoFailed(true)} style={{ width: Math.round(size * 0.62), height: Math.round(size * 0.62), objectFit: "contain" }} />
        : <span className="font-semibold" data-icon-placeholder style={{ color: "#fff", fontSize: Math.round(size * 0.42) }} aria-hidden="true">{item.name.slice(0, 1).toUpperCase()}</span>}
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
