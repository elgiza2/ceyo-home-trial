import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Trash2, Play, Pause, RefreshCw, Image as ImageIcon, Film, FileText, File } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { loadArtifact } from "@/lib/computer/artifactClient";
import { routineState, routineRecurrenceText } from "@/lib/ceyo/routineStatus";
import { isMediaFile } from "@/lib/previewKind";
import { loadPreviewFile, textToObjectUrl } from "@/lib/previewFile";
import { debounced } from "@/lib/realtimeGuard";
import { MediaLightbox } from "@/components/agent/MediaLightbox";


/** Real image/video thumbnail for a gallery tile: lazily loads the file
 *  only when the tile nears the viewport, shows the actual preview, and
 *  falls back to the kind icon while loading or on failure. */
function LibraryThumb({ row, kind, Icon }: { row: any; kind: string; Icon: any }) {
  const [url, setUrl] = useState("");
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (kind !== "images" && kind !== "videos") return;
    let alive = true; let objectUrl = "";
    const load = async () => {
      try {
        const loaded = await loadPreviewFile(row.id, row.name || "File");
        if (!alive || !loaded) return;
        if (loaded.kind === "binary") objectUrl = loaded.url;
        else if (loaded.mime.startsWith("image/")) objectUrl = textToObjectUrl(loaded.content, loaded.mime);
        else if (loaded.content.startsWith("data:")) objectUrl = loaded.content;
        if (objectUrl && alive) setUrl(objectUrl);
      } catch { /* icon fallback */ }
    };
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") { void load(); }
    else {
      const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { io.disconnect(); void load(); } }, { rootMargin: "240px" });
      io.observe(el);
      return () => { alive = false; io.disconnect(); if (objectUrl.startsWith("blob:")) URL.revokeObjectURL(objectUrl); };
    }
    return () => { alive = false; if (objectUrl.startsWith("blob:")) URL.revokeObjectURL(objectUrl); };
  }, [row.id, kind]);
  return <span ref={ref} className="library-thumb">{url ? (kind === "videos"
    ? <video src={url} muted playsInline preload="metadata" aria-hidden="true" />
    : <img src={url} alt="" loading="lazy" />) : <Icon size={34} strokeWidth={1.4} />}</span>;
}

export function ResourceList({ kind, query = "", botId, primary = false, gallery = false, filter = "all" }: { kind: "files" | "routines"; query?: string; botId?: string; primary?: boolean; gallery?: boolean; filter?: "all"|"images"|"videos"|"docs"|"files" }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<any[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<string | null>(null);
  const pendingRef = useRef(false);
  const [lightbox, setLightbox] = useState<{ url: string; mime: string; name: string; row: any } | null>(null);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const table = kind === "files" ? "agent_documents" : "agent_routines";
  const refresh = async () => {
    const db = supabase as any;
    // List columns only: select("*") pulled every file's full content (and every
    // routine's last_result history) just to render names — the library list
    // was megabytes on a phone. Content is fetched on download/preview.
    const cols = kind === "files" ? "id,name,mime,created_at,bot_id" : "id,title,goal,active,next_run_at,lease_until,interval_minutes,interval_hours,schedule_anchor_at,last_error,last_result,created_at,conversation_id";
    let request = db.from(table).select(cols).order("created_at", { ascending: false }).limit(100);
    // A bot's library holds only its own files; the primary bot also keeps files saved before libraries were per bot.
    const ownFiles = (q: any) => !botId ? q : primary ? q.or(`bot_id.eq.${botId},bot_id.is.null`) : q.eq("bot_id", botId);
    if (kind === "files") request = ownFiles(request);
    if (kind === "routines" && botId) {
      const { data, error: convError } = await db.from("conversations").select("id").eq("bot_id", botId).order("updated_at", { ascending: false }).limit(500);
      if (convError) { setError("Could not load routines. Try again."); setLoading(false); return; }
      request = request.in("conversation_id", (data || []).map((c: any) => c.id));
    }
    const { data, error: readError } = await request;
    if (kind === "files") {
      const artifacts = await ownFiles(db.from("agent_artifacts").select("id,name,mime,created_at").order("created_at", { ascending: false }).limit(100));
      setRows([...(data || []), ...(artifacts.data || []).map((row) => ({ ...row, artifact: true }))]);
      setError(readError || artifacts.error ? "Could not load your library. Try again." : "");
    } else { setRows(data || []); setError(readError ? "Could not load routines. Try again." : ""); }
    setLoading(false);
  };
  useEffect(() => { void refresh(); }, [kind, botId, primary]);
  useEffect(() => {
    if (kind !== "routines") return;
    const timer = setInterval(() => { if (!document.hidden) setNow(Date.now()); }, 30_000);
    // Owner-filtered subscription (was: every routine change RLS let through)
    // with burst-coalesced refetch.
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let alive = true;
    const refreshSoon = debounced(() => void refresh(), 400, 2_000);
    void import("@/lib/cachedUser").then(({ getCachedUser }) => getCachedUser()).then((user) => {
      if (!alive || !user) return;
      channel = supabase.channel(`routine-list:${user.id}:${botId || "all"}`)
        .on("postgres_changes", { event: "*", schema: "public", table: "agent_routines", filter: `user_id=eq.${user.id}` }, refreshSoon)
        .subscribe();
    }).catch(() => {});
    return () => { alive = false; refreshSoon.cancel(); clearInterval(timer); if (channel) void supabase.removeChannel(channel); };
  }, [kind, botId, primary]);
  const toggleRoutine = async (row: any) => {
    if (pendingRef.current) return;
    pendingRef.current = true;
    setPending(row.id);
    try {
      const { data, error } = await supabase.from("agent_routines").update({ active: !row.active }).eq("id", row.id).eq("active", row.active).select("id").maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Routine changed. Refresh and try again.");
      await refresh();
    } catch { toast.error("Could not update this routine. Try again."); }
    finally { pendingRef.current = false; setPending(null); }
  };
  const remove = async (id: string) => {
    const row = rows.find((item) => item.id === id);
    if (row?.artifact) {
      const found = await supabase.from("agent_artifacts").select("storage_path").eq("id", id).single();
      if (found.error) { toast.error("Could not open this file. Try again."); return; }
      const removed = await supabase.storage.from("agent-artifacts").remove([found.data.storage_path]);
      if (removed.error) { toast.error("Could not delete this file. Try again."); return; }
    }
    const { error } = await (supabase as any).from(row?.artifact ? "agent_artifacts" : table).delete().eq("id", id);
    if (error) toast.error("Could not delete this item. Try again."); else await refresh();
  };
  const download = async (row: any) => {
    let content = row.content;
    if (!row.artifact && content == null) { const found = await (supabase as any).from("agent_documents").select("content").eq("id", row.id).single(); if (found.error) { toast.error("Could not download this file. Try again."); return; } content = found.data?.content || ""; }
    let blob = new Blob([content || ""], { type: row.mime || "text/plain" });
    if (row.artifact) { try { const artifact = await loadArtifact(row.id); if (!artifact) throw new Error("File unavailable"); blob = artifact.blob; } catch { toast.error("Could not download this file"); return; } }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = row.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  /** Tapping a file previews it: images and videos open in the MediaLightbox
   *  popup over the Library; every other file opens the dedicated preview
   *  page (/library/preview/:id). */
  const openRow = async (row: any) => {
    if (kind !== "files") return;
    if (!isMediaFile(row.name || "", row.mime)) {
      navigate(`/library/preview/${encodeURIComponent(row.id)}`);
      return;
    }
    if (previewing) return;
    setPreviewing(row.id);
    try {
      const loaded = await loadPreviewFile(row.id, row.name || "File");
      if (!loaded) { toast.error("Could not load this file"); return; }
      if (loaded.kind === "binary") {
        setLightbox({ url: loaded.url, mime: loaded.mime, name: loaded.name, row });
      } else if (loaded.mime.startsWith("image/")) {
        // An image stored as document text (e.g. SVG) renders from a blob URL.
        setLightbox({ url: textToObjectUrl(loaded.content, loaded.mime), mime: loaded.mime, name: loaded.name, row });
      } else {
        navigate(`/library/preview/${encodeURIComponent(row.id)}`);
      }
    } finally {
      setPreviewing(null);
    }
  };
  const closeLightbox = () => {
    if (lightbox) URL.revokeObjectURL(lightbox.url);
    setLightbox(null);
  };
  if (loading) return <p className="p-4 text-muted-foreground" role="status">Loading…</p>;
  if (error) return <div className="p-4"><p className="text-destructive" role="alert">{error}</p><Button variant="ghost" onClick={() => void refresh()}><RefreshCw />Retry</Button></div>;
  const shown = rows.filter((r) => `${r.name || r.title} ${r.goal || ""}`.toLowerCase().includes(query.toLowerCase()));
  // B13: the library can hold duplicate rows (same Apify run / .txt saved
  // twice). Dedupe at render time — files by name + source, routines by
  // title + goal — without changing the fetch.
  const seenKeys = new Set<string>();
  const deduped = shown.filter((r) => {
    const key = kind === "files"
      ? `${r.name || ""}|${r.source ?? (r.artifact ? "artifact" : "")}`
      : `${r.title || ""}|${r.goal || ""}`;
    if (seenKeys.has(key)) return false;
    seenKeys.add(key);
    return true;
  });
  const kindOf = (r:any) => { const m=(r.mime||"").toLowerCase(), n=(r.name||"").toLowerCase(); if(m.startsWith("image/")||/\.(png|jpe?g|webp|gif|svg|avif)$/.test(n)) return "images"; if(m.startsWith("video/")||/\.(mp4|webm|mov|m4v)$/.test(n)) return "videos"; if(m.includes("pdf")||m.includes("document")||m.startsWith("text/")||/\.(pdf|docx?|txt|md|rtf|odt)$/.test(n)) return "docs"; return "files"; };
  const visible = gallery && filter!=="all" ? deduped.filter((r)=>kindOf(r)===filter) : deduped;
  if (gallery && kind==="files") return <div className="library-grid">{!visible.length && <p className="library-empty">No saved files</p>}{visible.map((row)=>{const k=kindOf(row); const Icon=k==="images"?ImageIcon:k==="videos"?Film:k==="docs"?FileText:File; return <div key={row.id} className="library-tile" data-kind={k}><button type="button" className="library-tile-main" disabled={previewing===row.id} aria-label={`Preview ${row.name}`} onClick={()=>void openRow(row)}><LibraryThumb row={row} kind={k} Icon={Icon} /><strong>{row.name||row.title}</strong><small>{new Date(row.created_at).toLocaleDateString()}</small></button><div className="library-tile-actions"><Button variant="ghost" size="icon-sm" aria-label={`Download ${row.name}`} onClick={()=>download(row)}><Download/></Button><Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.name}`} onClick={()=>void remove(row.id)}><Trash2/></Button></div></div>;})}{lightbox && <MediaLightbox open onClose={closeLightbox} name={lightbox.name} url={lightbox.url} mime={lightbox.mime} onDownload={() => void download(lightbox.row)} />}</div>;
  return <div className="px-4">{!deduped.length && <p className="py-8 text-muted-foreground">{kind === "files" ? "No saved files" : "No routines"}</p>}{deduped.map((row) => { const recurrence = routineRecurrenceText(row); return (<div key={row.id} className="flex items-start gap-2 border-b border-border py-3">
    <div className="min-w-0 flex-1">{kind === "files" ? <button type="button" className="block min-w-0 cursor-pointer text-start" disabled={previewing === row.id} aria-label={`Preview ${row.name}`} onClick={() => void openRow(row)}><strong className="block break-words">{row.name || row.title}</strong></button> : <strong className="block break-words">{row.name || row.title}</strong>}{kind === "routines" && <><p className="text-sm text-muted-foreground break-words">{row.goal}</p>{recurrence && <p className="text-xs text-muted-foreground">{recurrence}</p>}<small className={routineState(row, now) === "overdue" ? "text-destructive" : "text-muted-foreground"}>{({ paused: "Paused", running: "Running", overdue: "Overdue", scheduled: "Scheduled" })[routineState(row, now)]}</small>{row.active && <p className="text-xs text-muted-foreground">{routineState(row, now) === "overdue" ? "Due: " : "Next: "}<span dir="ltr">{new Date(row.next_run_at).toLocaleString()}</span></p>}{row.last_error && <p className="break-words text-sm text-destructive">{row.last_error}</p>}{row.last_result && <details className="mt-2"><summary className="cursor-pointer text-sm text-muted-foreground">Last result</summary><p className="mt-1 whitespace-pre-wrap break-words text-sm">{row.last_result}</p></details>}</>}</div>
    {kind === "files" ? <Button variant="ghost" size="icon-sm" aria-label={`Download ${row.name}`} onClick={() => download(row)}><Download /></Button> : <Button variant="ghost" size="icon-sm" disabled={pending !== null} aria-busy={pending === row.id} title={row.active ? "Pause" : "Resume"} aria-label={row.active ? `Pause ${row.title}` : `Resume ${row.title}`} onClick={() => void toggleRoutine(row)}>{row.active ? <Pause /> : <Play />}</Button>}
    <Button variant="ghost" size="icon-sm" disabled={pending !== null} aria-label={`Delete ${row.name || row.title}`} onClick={() => void remove(row.id)}><Trash2 /></Button>
  </div>); })}
  {lightbox && <MediaLightbox open onClose={closeLightbox} name={lightbox.name} url={lightbox.url} mime={lightbox.mime} onDownload={() => void download(lightbox.row)} />}
  </div>;
}