import type { ReactNode } from "react";

/** Direction 2 "one line": every full preview page (file, video, image,
 *  coding project) is pure content on black with a single floating glass
 *  line at the bottom — back/close, the name, and the actions. Nothing
 *  else on screen, no header, no crowded toolbars. */
export function PreviewGlassBar({ name, leading, children }: {
  name: string;
  leading: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      data-testid="preview-glass-bar"
      className="absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 mx-auto flex h-14 w-auto max-w-xl items-center gap-2 rounded-full border border-white/15 bg-white/10 px-2 text-white shadow-[0_18px_50px_rgba(0,0,0,.55)] backdrop-blur-2xl backdrop-saturate-150"
    >
      {leading}
      <span dir="auto" className="min-w-0 flex-1 truncate px-1 text-center text-sm font-medium" title={name}><bdi>{name}</bdi></span>
      {children}
    </div>
  );
}

export const previewBarButtonClass =
  "h-10 w-10 shrink-0 rounded-full bg-transparent text-white hover:bg-white/15 hover:text-white [&_svg]:size-5";
