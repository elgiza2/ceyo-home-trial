import { useReducer, useState } from "react";
import { Bot, Check, ExternalLink, Globe, Hand, RotateCcw, Square } from "lucide-react";
import {
  browserReducer, handBackMessage, initialBrowserState, safeLiveUrl, siteLabel,
  stopMessage, takeoverMessage,
} from "@/lib/ceyo/internalBrowser";

/**
 * Ceyo's internal browser, inside the chat: the bot drives the live
 * window while the user watches; the user can take over, hand control
 * back, or stop at any moment.
 */
export function InternalBrowserCard({ data, onMessage }: { data: Record<string, unknown>; onMessage: (message: string) => void }) {
  const url = safeLiveUrl(data.url, typeof window !== "undefined" ? window.location.origin : "");
  const site = siteLabel(data.site);
  const task = typeof data.task === "string" ? data.task : "";
  const [state, dispatch] = useReducer(browserReducer, undefined, () => initialBrowserState(site, task));
  const [reloads, setReloads] = useState(0);
  const status = state.mode === "ai" ? "Your bot is driving — watch live"
    : state.mode === "user" ? "You are in control"
    : state.mode === "stopped" ? "Stopped" : "Done";
  return (
    <div className="cx-card cx-handoff cx-ibrowser" aria-label="Ceyo internal browser">
      <div className="cx-handoff-head">
        <span className="cx-app-icon"><Globe size={20} /></span>
        <span className="cx-app-text">
          <b>{site || "Browser"}</b>
          <small>{task ? `${task} · ` : ""}{status}</small>
        </span>
        <span className={`cx-ibrowser-dot cx-ibrowser-dot-${state.mode}`} aria-hidden="true" />
      </div>
      {url && state.mode !== "stopped" && (
        <iframe
          key={reloads}
          title="Ceyo internal browser"
          src={url}
          sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
          allow="clipboard-read; clipboard-write"
          className="cx-handoff-frame cx-ibrowser-frame"
        />
      )}
      <div className="cx-handoff-actions cx-ibrowser-actions">
        {state.mode === "ai" && (
          <button type="button" className="cx-handoff-main" onClick={() => { dispatch({ type: "takeover" }); onMessage(takeoverMessage(site)); }}>
            <Hand size={16} />Take over
          </button>
        )}
        {state.mode === "user" && (
          <button type="button" className="cx-handoff-main" onClick={() => { dispatch({ type: "hand_back" }); onMessage(handBackMessage(site)); }}>
            <Bot size={16} />Give back to bot
          </button>
        )}
        {state.mode !== "stopped" && state.mode !== "done" && (
          <button type="button" className="cx-handoff-alt" onClick={() => { dispatch({ type: "stop" }); onMessage(stopMessage(site)); }}>
            <Square size={15} />Stop
          </button>
        )}
        {url && state.mode !== "stopped" && (
          <button type="button" className="cx-handoff-alt" onClick={() => setReloads((n) => n + 1)}>
            <RotateCcw size={15} />Reload view
          </button>
        )}
        {url && (
          <a className="cx-handoff-alt" href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={15} />Full screen
          </a>
        )}
        {state.mode === "stopped" && <span className="cx-app-done"><Check size={15} />Stopped</span>}
      </div>
    </div>
  );
}
