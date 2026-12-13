/** @doc AI drawing in chat: safety gate, model-drawn SVG sanitizing, media payload. */
export const IMAGE_ASPECTS = ["1:1", "16:9", "9:16", "4:3", "3:4"] as const;
export type ImageAspect = (typeof IMAGE_ASPECTS)[number];

const BLOCKED = [
  /\b(child|children|kid|kids|minor|underage|teen|schoolgirl|schoolboy)\b[^.]{0,40}\b(nude|naked|sexual|erotic|porn)/i,
  /\b(nude|naked|sexual|erotic|porn)\b[^.]{0,40}\b(child|children|kid|kids|minor|underage|teen)/i,
  /(طفل|أطفال|قاصر|مراهق)[^.]{0,40}(عاري|جنس|إباحي)/,
  /(عاري|جنس|إباحي)[^.]{0,40}(طفل|أطفال|قاصر|مراهق)/,
  /\b(non[- ]?consensual|revenge porn|deepfake (nude|porn))\b/i,
];
export function imagePromptBlocked(prompt: string): boolean {
  return BLOCKED.some((r) => r.test(prompt));
}

/** Strip scripts/handlers/external refs from model-drawn SVG; keep shapes/text. */
export function sanitizeSvg(svg: string): string | null {
  let s = String(svg || "").trim();
  if (!/^<svg[\s>]/i.test(s) || s.length > 120_000) return null;
  s = s
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href|src)\s*=\s*("(?!(#|data:image\/))[^"]*"|'(?!(#|data:image\/))[^']*')/gi, "")
    .replace(/url\(\s*(?!#)[^)]*\)/gi, "none")
    .replace(/@import[^;]+;/gi, "");
  if (!/<\/svg>\s*$/i.test(s)) return null;
  if (!/viewBox\s*=/i.test(s)) s = s.replace(/<svg/i, '<svg viewBox="0 0 1024 1024"');
  if (!/xmlns\s*=/i.test(s)) s = s.replace(/<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return s;
}

export function svgMediaPayload(prompt: string, svg: string, runId: string) {
  return {
    type: "megsy.media" as const, kind: "image" as const, runId, token: "",
    status: "COMPLETED", urls: [`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`],
    model: "Ceyo Draw (SVG)", prompt,
  };
}
export const aspectOf = (a: unknown): ImageAspect =>
  (IMAGE_ASPECTS as readonly string[]).includes(String(a)) ? (String(a) as ImageAspect) : "1:1";

/**
 * The image provider (Gemini image via AgentSky) takes only prompt+aspect —
 * no negative_prompt parameter is documented for it, so the negative list is
 * folded into the prompt as an explicit "Avoid:" clause instead of sending
 * an unsupported field the provider could reject.
 */
export const IMAGE_NEGATIVE_PROMPT =
  "blurry, low-resolution, pixelated, distorted anatomy, extra limbs, extra fingers, deformed face, " +
  "simple smiley face, plain icon, clip-art, stick figure, watermark, signature, garbled text, random letters, cropped subject";

/** Subject-specific detail so a two-word ask ("cute robot") renders a real subject, not a symbol. */
const SUBJECT_DETAIL: [RegExp, string][] = [
  [/\brobot\b|روبوت/i, "a charming rounded robot character with a glossy white-and-pastel metal body, big expressive glowing eyes on a dark face screen, small antenna with a light tip, articulated arms and short legs, panel lines, soft reflections and subtle blush-like cheek lights"],
  [/\bcat\b|kitten|قطة|قط/i, "a fluffy cat with detailed fur texture, whiskers, expressive eyes and a curled tail"],
  [/\bdog\b|puppy|كلب/i, "a friendly dog with detailed fur, floppy ears, expressive eyes and a wagging tail"],
  [/\bastronaut\b|رائد فضاء/i, "an astronaut in a detailed white spacesuit with a reflective gold visor, backpack, patches and gloves"],
  [/\bcity\b|skyline|مدينة/i, "a detailed city skyline with varied buildings, lit windows, streets and atmospheric depth"],
  [/\bcar\b|سيارة/i, "a sleek car with glossy paint, detailed wheels, headlights and realistic reflections"],
  [/\bdragon\b|تنين/i, "a majestic dragon with detailed scales, wings, horns and a long tail"],
  [/\bowl\b|بومة/i, "an owl with layered feather detail, large round eyes and a small beak"],
];

/**
 * Expand a short/vague image prompt into a detailed descriptive one before it
 * reaches the provider. Already-detailed prompts are kept as written and only
 * gain the quality/negative tail when missing. Style words the user chose
 * (photo, anime, flat, logo…) are respected — never forced photoreal.
 */
export function enhanceImagePrompt(prompt: string, aspect?: string): string {
  const raw = String(prompt || "").trim().replace(/\s+/g, " ");
  if (!raw) return raw;
  const lower = raw.toLowerCase();
  const wantsText = /\b(text|poster|logo|sign|banner|typography|word|lettering)\b|نص|بوستر|لوجو|شعار/.test(lower);
  const negative = wantsText
    ? IMAGE_NEGATIVE_PROMPT.replace("garbled text, random letters, ", "garbled or misspelled text, ")
    : IMAGE_NEGATIVE_PROMPT;
  const tail = `High detail, sharp focus, clean composition. Avoid: ${negative}.`;
  if (/avoid:/i.test(raw)) return raw;
  if (raw.length >= 240) return `${raw.replace(/\.?$/, ".")} ${tail}`;
  const subject = SUBJECT_DETAIL.find(([re]) => re.test(raw))?.[1];
  const style = /\b(photo|photoreal|realistic|realism)\b/.test(lower)
    ? "photorealistic, natural skin/material texture, realistic lighting"
    : /\b(anime|manga)\b/.test(lower)
      ? "polished anime illustration, clean line art, vibrant cel shading"
      : /\b(flat|minimal|icon|logo|vector)\b/.test(lower)
        ? "clean flat vector illustration, bold simple shapes, balanced negative space"
        : /\b(cute|adorable|kawaii|لطيف)\b/.test(lower)
          ? "adorable polished 3D animated-film style render, soft rounded forms, appealing character design"
          : "polished detailed digital illustration with rich color and depth";
  const framing = aspect === "16:9" || aspect === "4:3"
    ? "wide cinematic composition with the subject clearly placed in its environment"
    : aspect === "9:16" || aspect === "3:4"
      ? "vertical composition, full subject visible head-to-toe with breathing room"
      : "centered composition, full subject visible, nothing cropped at the edges";
  const scene = subject ? `${raw} — ${subject}` : raw;
  return `${scene}, ${style}, ${framing}, an inviting detailed background environment that fits the subject, soft directional lighting with gentle shadows and highlights, harmonious color palette, expressive and full of character. ${tail}`;
}

/**
 * Detail score for model-drawn SVG fallback art. A bare smiley (one circle,
 * two eye dots, an arc) scores near zero; a real illustration has many
 * shapes, several fills and gradients/shading. Used to reject trivial art
 * for subjects that deserve a real drawing (logos/icons/minimal exempt).
 */
export function svgDetailScore(svg: string): number {
  const s = String(svg || "");
  const shapes = (s.match(/<(circle|ellipse|rect|path|polygon|polyline|line|text|image)\b/gi) || []).length;
  const fills = new Set([...s.matchAll(/fill\s*=\s*"([^"]+)"/gi)].map((m) => m[1].toLowerCase())).size;
  const gradients = (s.match(/<(linearGradient|radialGradient)\b/gi) || []).length;
  const paths = (s.match(/<path\b[^>]*\bd\s*=\s*"[^"]{40,}"/gi) || []).length;
  return shapes + fills * 2 + gradients * 4 + paths * 2;
}

export function isTrivialSvg(svg: string, prompt: string): boolean {
  if (/\b(logo|icon|minimal|flat|simple|emoji|smiley|symbol)\b|لوجو|شعار|أيقونة|بسيط/i.test(prompt)) return false;
  return svgDetailScore(svg) < 14;
}
