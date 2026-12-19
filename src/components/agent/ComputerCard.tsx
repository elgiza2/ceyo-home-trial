import { useState } from "react";
import { ArrowLeft, Check, Monitor, MousePointerClick } from "lucide-react";
import { FilePreview } from "@/pages/agent/hub/FilePreview";

/** Live computer window in chat: watch inline, take control full-screen, back. */
export function ComputerCard({ data, ar }: { data: Record<string, unknown>; ar?: boolean }) {
  const rawUrl = typeof data.url === "string" && /^https:\/\//.test(data.url) ? data.url : "";
  const url = rawUrl && typeof window !== "undefined" && new URL(rawUrl).origin === window.location.origin ? "" : rawUrl;
  const site = typeof data.site === "string" ? data.site.replace(/^https?:\/\//, "").split("/")[0] : "";
  const [open, setOpen] = useState(false);
  const done = ["done", "closed", "finished", "completed"].includes(String(data.status || ""));
  if (done) return (
    <div className="cx-card cx-computer cx-computer-done" aria-label={ar ? "كمبيوتر سيو" : "Ceyo computer"}>
      <span className="cx-computer-icon"><Check size={16} /></span>
      <span className="cx-computer-text"><b>{site || (ar ? "الكمبيوتر" : "Computer")}</b><small>{ar ? "خلص وقفل" : "Done — closed"}</small></span>
    </div>
  );
  const frame = url ? (
    <iframe title={ar ? "كمبيوتر سيو" : "Ceyo computer"} src={url} sandbox="allow-same-origin allow-scripts allow-forms allow-popups" allow="clipboard-read; clipboard-write" className="cx-computer-frame" />
  ) : null;
  if (open) return (
    <div className="cx-computer-full" role="dialog" aria-label={ar ? "كمبيوتر سيو" : "Ceyo computer"}>
      <div className="cx-computer-bar">
        <button type="button" className="cx-computer-back" onClick={() => setOpen(false)}><ArrowLeft size={18} />{ar ? "رجوع" : "Back"}</button>
        <span className="cx-computer-site"><i />{site || (ar ? "الكمبيوتر" : "Computer")}</span>
      </div>
      {frame}
    </div>
  );
  return (
    <div className="cx-card cx-computer" aria-label={ar ? "كمبيوتر سيو" : "Ceyo computer"}>
      <div className="cx-computer-head">
        <span className="cx-computer-icon"><Monitor size={18} /></span>
        <span className="cx-computer-text"><b>{site || (ar ? "الكمبيوتر" : "Computer")}</b><small><i />{ar ? "شغال دلوقتي" : "Live now"}</small></span>
      </div>
      {(data as any).screenshot?.id ? <FilePreview id={(data as any).screenshot.id} name={(data as any).screenshot.name || "screenshot.jpg"} mime={(data as any).screenshot.mime || "image/jpeg"} /> : null}
      {frame}
      <button type="button" className="cx-computer-main" onClick={() => setOpen(true)} disabled={!url}>
        <MousePointerClick size={16} />{ar ? "اتحكم بنفسك" : "Take control"}
      </button>
    </div>
  );
}
