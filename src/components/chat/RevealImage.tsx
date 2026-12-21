/** @doc Content images fade in over a lightweight CSS mosaic while they
 *  load/generate. This used to be a WebGL (three.js/img-fx) shader: on
 *  phones — especially inside the Android WebView — each live effect held
 *  a WebGL context and churned the GPU at full card size, freezing the
 *  whole app while an image generated (Hamza, Dec 14 2026). The CSS
 *  version animates only opacity/transform (compositor-only, no JS, no
 *  WebGL, no extra bundle) and unmounts the moment the image is ready. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

function reducedMotion() {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** "Generating" placeholder (no image yet), label above the mosaic. */
export function ImageGeneratingPlaceholder({ aspectRatio, borderRadius = 20, children }: {
  aspectRatio?: string;
  borderRadius?: number;
  children?: ReactNode;
}) {
  return (
    <span className="cx-img-generating relative block h-full w-full overflow-hidden" style={{ aspectRatio, borderRadius }} role="status" data-img-generating="css">
      <span className="absolute inset-0 grid place-items-center">{children}</span>
    </span>
  );
}

export interface RevealImageProps {
  src: string;
  alt: string;
  className?: string;
  fill?: boolean;
  borderRadius?: number;
  onError?: () => void;
}

/** Image fades in over the CSS mosaic once loaded, then the mosaic
 *  unmounts. A stalled load can never hide the image forever: after
 *  6s we settle plainly (the <img> keeps loading underneath). */
export function RevealImage({ src, alt, className, fill, borderRadius = 12, onError }: RevealImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [settled, setSettled] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setLoaded(false);
    setSettled(reducedMotion());
    timer.current = setTimeout(() => setSettled(true), 6000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [src]);

  const visible = loaded || settled;
  const wrapStyle: CSSProperties = fill
    ? { position: "absolute", inset: 0, display: "block", borderRadius, overflow: "hidden" }
    : { position: "relative", display: "inline-block", maxWidth: "100%", borderRadius, overflow: "hidden", lineHeight: 0, minWidth: visible ? undefined : 160, minHeight: visible ? undefined : 120 };
  const imgStyle: CSSProperties = {
    ...(fill ? { width: "100%", height: "100%", objectFit: "cover" as const, display: "block" } : {}),
    opacity: visible ? 1 : 0,
    transition: "opacity 350ms ease",
  };

  return (
    <span style={wrapStyle} data-reveal-image={visible ? "done" : "loading"}>
      {!visible && <span aria-hidden="true" className="cx-img-generating absolute inset-0" />}
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={className}
        style={imgStyle}
        onLoad={() => { setLoaded(true); if (timer.current) clearTimeout(timer.current); }}
        onError={() => { setLoaded(true); setSettled(true); onError?.(); }}
      />
    </span>
  );
}
