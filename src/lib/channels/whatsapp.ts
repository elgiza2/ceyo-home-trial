/** WhatsApp-via-Keiki pure helpers: payload parsing, phone normalization,
 *  signature verification and user-facing texts. No I/O here. */

export const WHATSAPP_NUMBER = "+12172105159";
export const LINK_BASE = "https://app.ceyo.si/link/whatsapp";

export function normalizePhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  let v = raw.trim().replace(/@.*$/, "").replace(/[^\d+]/g, "");
  if (v.startsWith("00")) v = `+${v.slice(2)}`;
  if (!v.startsWith("+")) v = `+${v}`;
  return /^\+\d{7,15}$/.test(v) ? v : null;
}

export type KeikiInbound = {
  phone: string;
  text: string;
  messageId: string;
  turnId: string | null;
  turnUrl: string | null;
  channel: string | null;
  conversationId: string | null;
  heldBack: boolean;
};

const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const obj = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** Defensive parse of Keiki external-harness turn payloads (keiki.turn /
 *  keiki.turn.arrival) and generic webhook shapes. Returns null for
 *  non-message events (reactions, cancellations, delivery receipts...). */
export function parseKeikiPayload(raw: unknown): KeikiInbound | null {
  const p = obj(raw);
  const type = str(p.type);
  if (type && !["keiki.turn", "keiki.turn.arrival", "turn.ready", "message", "message.received", "whatsapp.message"].includes(type)) return null;
  const keiki = obj(p.keiki);
  const turnUrl = str(keiki.turnUrl) ?? str(p.turnUrl);
  const turnId = str(p.turnId) ?? str(p.turn_id);
  const channel = str(p.channel) ?? str(obj(p.envelope).channel);
  if (channel && !/whats|wa\b/i.test(channel) && type?.startsWith("keiki.")) return null;

  const messages = Array.isArray(p.messages) ? p.messages : [];
  const first = obj(messages[0]);
  const sender = obj(first.sender);
  const contact = obj(p.contact);
  const from = obj(p.from);
  const envelope = obj(p.envelope);
  const phone = normalizePhone(
    sender.id ?? sender.phone ?? envelope.from ?? envelope.senderId ?? envelope.contactId ??
    contact.phone ?? contact.id ?? from.phone ?? from.id ?? p.from ?? p.phone ?? p.sender ??
    p.conversationId ?? p.conversation_id,
  );
  if (!phone) return null;
  const textParts = messages.length
    ? messages.map((m) => str(obj(m).text) ?? "").filter(Boolean)
    : [str(p.text) ?? str(obj(p.message).text) ?? str(obj(p.message).body) ?? str(p.body) ?? ""];
  const text = textParts.join("\n").trim().slice(0, 10000);
  if (!text) return null;
  const messageId =
    str(first.messageId) ?? str(first.message_id) ?? str(first.id) ??
    str(p.messageId) ?? str(p.eventId) ?? turnId ?? `${phone}:${text.slice(0, 64)}`;
  return { phone, text, messageId, turnId, turnUrl, channel, conversationId: str(p.conversationId) ?? str(p.conversation_id) ?? phone, heldBack: p.heldBack === true };
}

/** Keiki-Signature: t=<unix>,v1=<hex HMAC-SHA256(secret,"<t>.<raw-body>")>
 *  (multiple v1 during rotation). Also accepts a plain shared-secret header
 *  value equal to the secret. Fail-closed: an empty secret never verifies. */
export async function verifyKeikiSignature(rawBody: string, header: string | null, secret: string, nowMs = Date.now()): Promise<boolean> {
  if (!header || !secret) return false;
  // Constant-time plain-secret comparison (same shape as the HMAC check).
  if (header.length === secret.length
    && [...header].reduce((d, ch, i) => d | (ch.charCodeAt(0) ^ secret.charCodeAt(i)), 0) === 0) return true;
  const parts = Object.fromEntries(header.split(",").map((s) => { const i = s.indexOf("="); return [s.slice(0, i).trim(), s.slice(i + 1).trim()]; }));
  const t = Number(parts.t);
  if (!Number.isFinite(t) || Math.abs(nowMs / 1000 - t) > 300) return false;
  const candidates = header.split(",").map((s) => s.trim()).filter((s) => s.startsWith("v1=")).map((s) => s.slice(3));
  if (!candidates.length) return false;
  // Keiki shows the secret as whsec_...; HMAC key is that full value.
  // Also accept the stripped form in case it was stored without prefix.
  const variants = secret.startsWith("whsec_") ? [secret, secret.slice(6)] : [secret, `whsec_${secret}`];
  for (const variant of variants) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(variant), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${parts.t}.${rawBody}`));
    const hex = Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
    if (candidates.some((c) => c.length === hex.length && [...c].reduce((d, ch, i) => d | (ch.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0)) return true;
  }
  return false;
}

export function linkUrl(code: string) { return `${LINK_BASE}?code=${encodeURIComponent(code)}`; }

export function unlinkedText(code: string) {
  return `أهلًا بيك في Ceyo 👋\nقبل ما نبدأ، اربط حسابك في Ceyo برقم الواتساب ده من اللينك ده:\n${linkUrl(code)}\nاللينك صالح 15 دقيقة. بعد الربط كلمني هنا عادي، ورسايلك هتروح لشات البوت الأساسي في حسابك.\n\nWelcome to Ceyo 👋 Link your Ceyo account to this WhatsApp number first: ${linkUrl(code)} (valid 15 minutes).`;
}

export function welcomeText(botName?: string) {
  return `تمام ✅ اتربط حسابك. أنا ${botName || "Ceyo"}، كلمني هنا في أي وقت ورسايلك بتتسجل في شاتي الأساسي في حسابك. ابعت /new لو عايز تبدأ محادثة جديدة، و/unlink لو عايز تلغي الربط.`;
}
