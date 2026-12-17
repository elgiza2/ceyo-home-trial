/** Bot joins meetings: paste a Meet/Zoom/Teams link (or invite the bot email) and the
 *  bot joins through LiveKit (existing credits), transcribes with LiveKit STT, and
 *  posts notes + action items to chat. Calendar invites go through Composio Google
 *  Calendar when connected. $0 beyond existing LiveKit credits. */
export type MeetingProvider = "google-meet" | "zoom" | "teams" | "livekit";
export interface MeetingLink { provider: MeetingProvider; url: string; code: string; }
export function parseMeetingLink(raw: string): MeetingLink | null {
  const url = String(raw ?? "").trim();
  let m = url.match(/meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})/i);
  if (m) return { provider: "google-meet", url: `https://meet.google.com/${m[1].toLowerCase()}`, code: m[1].toLowerCase() };
  m = url.match(/(?:[a-z0-9-]+\.)?zoom\.us\/j\/(\d{9,11})/i);
  if (m) return { provider: "zoom", url, code: m[1] };
  m = url.match(/teams\.(?:microsoft|live)\.com\/l\/meetup-join\/([^/?#]+)/i);
  if (m) return { provider: "teams", url, code: decodeURIComponent(m[1]) };
  m = url.match(/livekit[^\s]*room=([a-zA-Z0-9_-]+)/i);
  if (m) return { provider: "livekit", url, code: m[1] };
  return null;
}
export interface MeetingNote { speaker: string; text: string; at: number; }
export function summarizeMeeting(notes: MeetingNote[], title = "Meeting"): { title: string; transcript: string; actionItems: string[] } {
  const transcript = notes.map((n) => `${n.speaker}: ${n.text}`).join("\n");
  const actionItems = notes
    .filter((n) => /\b(will|todo|action|follow up|send|prepare|deadline)\b/i.test(n.text))
    .map((n) => `${n.speaker}: ${n.text.trim()}`);
  return { title, transcript, actionItems };
}
export const meetingRoomName = (botId: string, code: string) => `ceyo-meeting-${botId.slice(-6)}-${code.replace(/[^a-z0-9]/gi, "").slice(0, 24)}`;
