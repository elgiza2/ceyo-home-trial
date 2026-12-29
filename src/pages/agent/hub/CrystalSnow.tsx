import { useEffect } from "react";

/**
 * Christmas crystal snowfall — approved preview v11 exactly.
 * Snow and Icicles (open source, MIT) via its official jsDelivr CDN.
 * ONE snow type only: crystal flakes (crystalChance: 1), falling only,
 * very light. No pile-up on replies/buttons, no fog/mist, no icicles.
 */
const SNOW_SRC = "https://cdn.jsdelivr.net/gh/wwylon/snow-and-icicles@0.6/dist/snow.min.js";

type SnowLib = { start: (opts: Record<string, unknown>) => void };

let started = false;

function startSnow() {
  if (started) return;
  const Snow = (window as unknown as { Snow?: SnowLib }).Snow;
  if (!Snow) return;
  started = true;
  Snow.start({
    preset: "powder",
    density: 0.28,
    sizeScale: 0.85,
    fallSpeed: 0.7,
    crystalChance: 1,
    mist: 0,
    fog: 0,
    warmup: 0,
    pile: false,
    icicles: false,
    ground: false,
    glass: "none",
    windowSnow: 0,
    interactive: false,
    clickShake: false,
    dblclickThrow: false,
    snowballs: false,
    snowmen: false,
    footprints: false,
    tilt: false,
    shake: false,
    sound: false,
    soundUrl: false,
    toggle: false,
    quality: "high",
    zIndex: 30,
  });
}

export function CrystalSnow() {
  useEffect(() => {
    try {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (document.documentElement.classList.contains("light")) return;
    } catch {
      return;
    }
    if ((window as unknown as { Snow?: SnowLib }).Snow) {
      startSnow();
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${SNOW_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", startSnow, { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = SNOW_SRC;
    script.async = true;
    script.addEventListener("load", startSnow, { once: true });
    document.head.appendChild(script);
  }, []);
  return null;
}
