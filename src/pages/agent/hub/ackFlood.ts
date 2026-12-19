/**
 * Ack-flood collapse for the chat UI.
 *
 * A retry storm once persisted the same queued-task acknowledgement
 * ("تمام، وصلتني وهعملها لك…") dozens of times, burying the real
 * conversation under identical bubbles. The server now dedupes new
 * acks, but chats that already contain the flood must read normally:
 * duplicate acks collapse into ONE bubble until a substantive agent
 * reply appears, after which a fresh ack may show again. User
 * messages in between do not reset it — that is exactly how the
 * flood interleaved. Nothing is deleted; this is display-only.
 */

const ACK_TEXTS = new Set([
  "تمام، وصلتني وهعملها لك، وهقولك أول ما تخلص. لو عايز تلغيها قولي «الغيها».",
  "تمام، وصلتني وهعملها لك، وهقولك أول ما تخلص. لو عايز تلغيها قولي «الغيها»",
  "Got it — I’ll get it done and tell you as soon as it’s ready. Say “cancel it” if you want to drop it.",
  "Got it — I'll get it done and tell you as soon as it's ready. Say \"cancel it\" if you want to drop it.",
]);

const normalize = (text: string) => (text || "").replace(/\s+/g, " ").trim();

export function isAckText(text: string): boolean {
  return ACK_TEXTS.has(normalize(text));
}

export interface AckCollapsible {
  role: "user" | "agent";
  text: string;
  /** Cards/attachments make a bubble substantive even with ack text. */
  hasCards?: boolean;
}

/**
 * Returns the bubbles to render plus, per kept ack index in the
 * ORIGINAL list, how many duplicates were folded into it.
 */
export function collapseAckFlood<T extends AckCollapsible>(bubbles: readonly T[]): { visible: T[]; folded: Map<T, number> } {
  const visible: T[] = [];
  const folded = new Map<T, number>();
  let openAck: T | null = null;
  for (const bubble of bubbles) {
    const isAck = bubble.role === "agent" && !bubble.hasCards && isAckText(bubble.text);
    if (isAck) {
      if (openAck) {
        folded.set(openAck, (folded.get(openAck) ?? 0) + 1);
        continue;
      }
      openAck = bubble;
      visible.push(bubble);
      continue;
    }
    // A substantive agent reply closes the ack run; user messages don't.
    if (bubble.role === "agent" && (normalize(bubble.text) || bubble.hasCards)) openAck = null;
    visible.push(bubble);
  }
  return { visible, folded };
}
