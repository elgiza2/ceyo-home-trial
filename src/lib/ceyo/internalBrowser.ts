/**
 * Ceyo internal browser: a live browser window inside the chat.
 * The AI drives it; the user watches every step and can take over,
 * hand control back, or stop at any moment. Original implementation;
 * concepts (consent levels, takeover, sensitive-action confirmation)
 * follow the general pattern of MIT browser-agent projects.
 */
export type BrowserControlMode = "ai" | "user" | "stopped" | "done";
export type BrowserConsent = "observe" | "interact" | "advanced";

export interface InternalBrowserState {
  mode: BrowserControlMode;
  consent: BrowserConsent;
  site: string;
  task: string;
  steps: string[];
}

export const initialBrowserState = (site = "", task = ""): InternalBrowserState => ({
  mode: "ai", consent: "interact", site, task, steps: [],
});

export type BrowserEvent =
  | { type: "takeover" }
  | { type: "hand_back" }
  | { type: "stop" }
  | { type: "done" }
  | { type: "step"; label: string }
  | { type: "navigate"; site: string };

export function browserReducer(state: InternalBrowserState, event: BrowserEvent): InternalBrowserState {
  switch (event.type) {
    case "takeover":
      return state.mode === "stopped" || state.mode === "done" ? state : { ...state, mode: "user" };
    case "hand_back":
      return state.mode === "user" ? { ...state, mode: "ai" } : state;
    case "stop":
      return { ...state, mode: "stopped" };
    case "done":
      return { ...state, mode: "done" };
    case "step":
      return state.mode === "ai" ? { ...state, steps: [...state.steps.slice(-19), event.label] } : state;
    case "navigate":
      return { ...state, site: event.site };
  }
}

/** The AI may only act while it holds control and consent allows it. */
export function aiMayAct(state: InternalBrowserState, action: string): boolean {
  if (state.mode !== "ai") return false;
  if (state.consent === "observe") return ["read", "look", "open_internal"].includes(action);
  return true;
}

const SENSITIVE = /\b(pay|buy|checkout|delete|send|publish|transfer|password|otp|code|card)\b/i;
/** Sensitive actions always need the user's explicit confirmation card. */
export function needsConfirmation(action: string, label = ""): boolean {
  return SENSITIVE.test(`${action} ${label}`);
}

/** Messages the card sends back into the chat when the user intervenes. */
export function takeoverMessage(site: string): string {
  return `I took over the internal browser${site ? ` on ${site}` : ""}. Stop acting in the browser and wait until I hand control back.`;
}
export function handBackMessage(site: string): string {
  return `I handed the internal browser${site ? ` on ${site}` : ""} back to you. Look at the page to see where things stand, then continue the task from the exact step you stopped at.`;
}
export function stopMessage(site: string): string {
  return `I stopped the internal browser${site ? ` on ${site}` : ""}. Do not act in the browser anymore; tell me in one short line where the task stands.`;
}

/** Only https live-view URLs, never our own origin (sandbox escape). */
export function safeLiveUrl(raw: unknown, ownOrigin: string): string {
  if (typeof raw !== "string" || !/^https:\/\//.test(raw)) return "";
  try { return new URL(raw).origin === ownOrigin ? "" : raw; } catch { return ""; }
}

export function siteLabel(raw: unknown): string {
  return typeof raw === "string" ? raw.replace(/^https?:\/\//, "").split("/")[0] : "";
}
