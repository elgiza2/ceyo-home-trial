/** Full-screen rose-on-water background for every sign-in step. The poster
 *  paints first; the clip is skipped for reduced motion, data saver and the
 *  Android shell, which keep the still image. */
import { useEffect, useRef, useState } from "react";
import "./glass-auth.css";

const BASE = "/route-assets/auth/rose-water-v1";

export function AuthBackdrop() {
  const video = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
      nav.connection?.saveData || document.documentElement.dataset.ceyoShell === "android";
    if (still) return;
    const portrait = window.matchMedia?.("(orientation: portrait)")?.matches;
    setSrc(`${BASE}${portrait ? "-portrait" : ""}.mp4`);
  }, []);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true;
    void v.play?.()?.catch(() => undefined);
  }, [src]);
  return (
    <div className="glass-bg" aria-hidden="true">
      <picture>
        <source media="(orientation: portrait)" srcSet={`${BASE}-portrait-poster.jpg`} />
        <img src={`${BASE}-poster.jpg`} alt="" />
      </picture>
      {src && <video ref={video} src={src} autoPlay muted loop playsInline preload="auto" />}
    </div>
  );
}
