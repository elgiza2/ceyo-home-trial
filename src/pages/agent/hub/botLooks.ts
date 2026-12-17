/** Bot character looks: shape + solid colour, stored on this device per bot id. */
import type { AgentColor } from "@/lib/agentsky/client";

export type BotShape = { id: string; clip?: string; radius?: string; defaultHex: string; image?: string };

/** Original four bot shapes (owner order 2026-12-12: revert to how the
 *  bots were before the new characters — cloud, heart, ghost, bolt). */
export const BOT_SHAPES: BotShape[] = [
  { id: "cloud", radius: "58% 52% 46% 54% / 60% 58% 44% 46%", defaultHex: "#ffffff" },
  { id: "heart", clip: "polygon(50% 94%,14% 60%,3% 42%,3% 24%,12% 10%,28% 5%,42% 10%,50% 22%,58% 10%,72% 5%,88% 10%,97% 24%,97% 42%,86% 60%)", defaultHex: "#ff2d46" },
  { id: "ghost", clip: "polygon(50% 2%,74% 8%,90% 26%,96% 50%,96% 98%,80% 86%,64% 98%,50% 86%,36% 98%,20% 86%,4% 98%,4% 50%,10% 26%,26% 8%)", defaultHex: "#ec4899" },
  { id: "bolt", clip: "polygon(58% 0%,18% 56%,46% 56%,36% 100%,84% 40%,54% 40%)", defaultHex: "#ffd60a" },
  // Shodi HQ characters, alongside the original four (owner order Dec 17).
  { id: "shodi-shodi", defaultHex: "#ec4899", image: "/brand/characters/shodi-shodi.webp" },
  { id: "shodi-anchor", defaultHex: "#ec4899", image: "/brand/characters/shodi-anchor.webp" },
  { id: "shodi-challenger", defaultHex: "#ec4899", image: "/brand/characters/shodi-challenger.webp" },
  { id: "shodi-quietflame", defaultHex: "#ec4899", image: "/brand/characters/shodi-quietflame.webp" },
  { id: "shodi-stargazer", defaultHex: "#ec4899", image: "/brand/characters/shodi-stargazer.webp" },
  { id: "shodi-storyweaver", defaultHex: "#ec4899", image: "/brand/characters/shodi-storyweaver.webp" },
  { id: "shodi-sunbeam", defaultHex: "#ec4899", image: "/brand/characters/shodi-sunbeam.webp" },
  { id: "shodi-wanderer", defaultHex: "#ec4899", image: "/brand/characters/shodi-wanderer.webp" },
  { id: "shodi-wildcard", defaultHex: "#ec4899", image: "/brand/characters/shodi-wildcard.webp" },
];

/** Removed shapes (incl. the rejected Dec 12 characters) map onto the
 *  original four, so saved bots keep a stable look and never break. */
const LEGACY_SHAPES: Record<string, string> = {
  circle: "cloud", square: "cloud", puff: "cloud", drop: "cloud", pill: "cloud",
  pebble: "cloud", blob: "cloud", arch: "cloud", hexagon: "cloud", egg: "cloud",
  leaf: "cloud", ticket: "cloud",
  heart2: "heart", flower: "heart",
  moon: "ghost", shield: "ghost",
  diamond: "bolt", triangle: "bolt", hex: "bolt", octagon: "bolt", cross: "bolt",
  cat: "cloud", robot: "cloud", sprite: "cloud",
  owl: "cloud", panda: "cloud", astro: "cloud",
  nova: "cloud", boba: "cloud", sprout: "cloud",
};

export function normalizeBotShape(id: string): string {
  if (BOT_SHAPES.some((shape) => shape.id === id)) return id;
  return LEGACY_SHAPES[id] || "cloud";
}

export const BOT_COLORS: { hex: string; agent: AgentColor }[] = [
  { hex: "#ffffff", agent: "mono" },
  { hex: "#8f5e34", agent: "ember" },
  { hex: "#ff2d46", agent: "ember" },
  { hex: "#ff6a00", agent: "ember" },
  { hex: "#ff9f0a", agent: "sun" },
  { hex: "#14c96b", agent: "mint" },
  { hex: "#00b8a3", agent: "mint" },
  { hex: "#ec4899", agent: "ocean" },
  { hex: "#ec4899", agent: "aurora" },
  { hex: "#ff2fa0", agent: "rose" },
  { hex: "#7a7a7a", agent: "mono" },
  { hex: "#ffd60a", agent: "sun" },
  { hex: "#fb7185", agent: "ocean" },
  { hex: "#30d158", agent: "mint" },
  { hex: "#f472b6", agent: "aurora" },
  { hex: "#ff375f", agent: "rose" },
  { hex: "#a2845e", agent: "ember" },
];

const FALLBACK: Record<AgentColor, string> = {
  aurora: "#ec4899", ocean: "#ec4899", ember: "#ff2d46", mint: "#14c96b", sun: "#ff9f0a", rose: "#ff2fa0", mono: "#7a7a7a",
};

export type BotLook = { shape: string; hex: string };
const KEY = "ceyo_bot_looks_v1";

function readAll(): Record<string, BotLook> {
  if (typeof window === "undefined") return {};
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(KEY) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, BotLook>) : {};
  } catch { return {}; }
}
const HEX = /^#[0-9a-f]{6}$/i;

export function setBotLook(id: string, look: BotLook) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify({ ...readAll(), [id]: look })); } catch { /* storage unavailable */ }
}

/** Blue/purple bot colours are removed (owner rule: no blue in the app,
 *  pink #ec4899 is the Ceyo accent) — saved looks in those colours come
 *  back as Ceyo pink instead of the weird colour. */
const REMOVED_HEXES = new Set(["#1484ff", "#5ac8fa", "#8a55ff", "#bf5af2", "#8295ff", "#389dff", "#2f80ff", "#22c1e6"]);
export function normalizeBotHex(hex: string): string {
  return REMOVED_HEXES.has(hex.trim().toLowerCase()) ? "#ec4899" : hex;
}

function hash(value: string) { let h = 0; for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0; return Math.abs(h); }

export function lookFor(agent: { id?: string; name: string; color?: AgentColor; isDefault?: boolean }): BotLook {
  if (agent.isDefault) return { shape: "cloud", hex: "#ffffff" };
  const stored = agent.id ? readAll()[agent.id] : undefined;
  if (stored?.shape && typeof stored.shape === "string")
    return { shape: normalizeBotShape(stored.shape), hex: typeof stored.hex === "string" && HEX.test(stored.hex) ? normalizeBotHex(stored.hex) : FALLBACK[agent.color || "mono"] };
  const seed = hash(agent.id || agent.name);
  // Defaults stay on the original four; HQ bots are picker-chosen.
  return { shape: BOT_SHAPES[seed % 4].id, hex: FALLBACK[agent.color || "mono"] };
}

export function shapeStyle(look: BotLook): Record<string, string> {
  const shape = BOT_SHAPES.find((s) => s.id === normalizeBotShape(look.shape)) || BOT_SHAPES[0];
  return { "--look-fill": look.hex, "--look-clip": shape.clip || "none", "--look-radius": shape.radius || "0" };
}

export function agentColorFor(hex: string): AgentColor {
  const wanted = (hex || "").trim().toLowerCase();
  return BOT_COLORS.find((c) => c.hex === wanted)?.agent || "mono";
}

export function shapeImage(id: string): string | undefined {
  return BOT_SHAPES.find((s) => s.id === normalizeBotShape(id))?.image;
}
