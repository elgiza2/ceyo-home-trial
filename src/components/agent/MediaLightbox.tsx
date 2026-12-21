import { useCallback, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useUserLang } from "@/lib/authI18n";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PreviewGlassBar, previewBarButtonClass } from "./PreviewGlassBar";

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Fullscreen media viewer. It deliberately does NOT reuse the centered
 *  dialog geometry: the shared DialogContent centers with
 *  translate(-50%,-50%) while its zoom-in animation animates `transform`,
 *  which overrides that translate mid-animation — the viewer visibly
 *  jumped up and settled back down. Here the surface is inset-0 with no
 *  translate at all and only a fade, so opening is still and clean.
 *  Images support pinch zoom, pan while zoomed, and double-tap toggle. */
export function MediaLightbox({ open, onClose, name, url, mime, onDownload }: {
  open: boolean;
  onClose: () => void;
  name: string;
  url: string;
  mime: string;
  onDownload?: () => void;
}) {
  const isVideo = mime.startsWith("video/");
  const ar = useUserLang() === "ar-eg";
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; scale: number; cx: number; cy: number; x: number; y: number } | null>(null);
  const lastTap = useRef(0);

  const reset = useCallback(() => setView({ scale: 1, x: 0, y: 0 }), []);

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      gesture.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: view.scale,
        cx: (pts[0].x + pts[1].x) / 2, cy: (pts[0].y + pts[1].y) / 2,
        x: view.x, y: view.y,
      };
    } else {
      gesture.current = { dist: 0, scale: view.scale, cx: e.clientX, cy: e.clientY, x: view.x, y: view.y };
      const now = Date.now();
      if (now - lastTap.current < 300) {
        setView((v) => (v.scale > 1 ? { scale: 1, x: 0, y: 0 } : { scale: 2, x: 0, y: 0 }));
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length === 2 && g.dist > 0) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const scale = clamp(g.scale * (dist / g.dist), 1, 4);
      setView(scale <= 1 ? { scale: 1, x: 0, y: 0 } : { scale, x: g.x, y: g.y });
    } else if (pts.length === 1 && view.scale > 1) {
      setView((v) => ({ ...v, x: g.x + (e.clientX - g.cx), y: g.y + (e.clientY - g.cy) }));
    }
  };

  const endPointer = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size === 0) gesture.current = null;
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) { reset(); onClose(); } }}>
      <DialogContent
        data-testid="media-lightbox"
        className="left-0 top-0 h-dvh w-full max-w-none translate-x-0 translate-y-0 gap-0 overflow-hidden rounded-none border-0 bg-black p-0 shadow-none data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 md:max-h-none [&>button]:hidden"
        overlayClassName="bg-black"
        aria-describedby={undefined}
      >
        <DialogTitle className="sr-only">{name}</DialogTitle>
        <PreviewGlassBar
          name={name}
          leading={(
            <DialogClose asChild>
              <Button variant="ghost" className="h-11 shrink-0 gap-1 rounded-full bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/20 hover:text-white [&_svg]:size-5" aria-label={ar ? "رجوع" : "Back"}>
                {ar ? <ChevronRight /> : <ChevronLeft />}
                <span>{ar ? "رجوع" : "Back"}</span>
              </Button>
            </DialogClose>
          )}
        >
          {onDownload && (
            <Button variant="ghost" size="icon" className={previewBarButtonClass} aria-label={`Download ${name}`} onClick={onDownload}>
              <Download />
            </Button>
          )}
        </PreviewGlassBar>
        {isVideo ? (
          <div className="flex h-full w-full items-center pb-20"><video controls autoPlay playsInline src={url} className="max-h-full w-full object-contain" /></div>
        ) : (
          <div
            className="flex h-full w-full touch-none items-center justify-center overflow-hidden pb-20"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endPointer}
            onPointerCancel={endPointer}
          >
            <img
              src={url}
              alt={name}
              draggable={false}
              className="max-h-full w-auto max-w-full select-none object-contain"
              style={{
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
                transition: pointers.current.size ? "none" : "transform .25s cubic-bezier(.22,1,.36,1)",
                cursor: view.scale > 1 ? "grab" : "zoom-in",
              }}
            />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
