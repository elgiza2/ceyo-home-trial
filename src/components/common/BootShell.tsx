/**
 * First-paint app shell: the chat frame (header pill + composer pill) with
 * no content, shown while the app chunk downloads. Replaces the old empty
 * black div, so opening the app never shows a black screen — the frame is
 * already there and the real chat swaps into it. Styles live in the inline
 * BOOT_STYLE in src/routes/__root.tsx (zero extra requests, theme-aware).
 */
export function BootShell() {
  return (
    <div className="ceyo-boot-shell" aria-hidden suppressHydrationWarning
      style={{ background: typeof location !== "undefined" &&
        ((location.hostname === "ceyo.si" || location.hostname === "www.ceyo.si") ||
        /^\/(checkout|pricing|terms|privacy|refund|subscription-terms)/
          .test(location.pathname)) ? "#ffffff" : "#131314" }}>
      <div className="ceyo-boot-head">
        <span className="ceyo-boot-menu"><i /><i /><i /></span>
        <span className="ceyo-boot-pill"><i className="ceyo-boot-dot" /><i className="ceyo-boot-name" /></span>
      </div>
      <div className="ceyo-boot-composer">
        <span className="ceyo-boot-plus" />
        <span className="ceyo-boot-wave"><i /><i /><i /><i /></span>
      </div>
    </div>
  );
}
