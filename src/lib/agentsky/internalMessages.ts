/** Continuation context remains persisted for the agent, but is never a chat bubble.
 * Voice-call turns are background memory/command input too (owner, Dec 15):
 * stored in the same conversation so the bot remembers and executes, but
 * never shown in chat — including call rows saved before the internal flag. */
export function isInternalMessage(metadata: unknown): boolean {
  if (typeof metadata !== "object" || metadata === null) return false;
  const m = metadata as Record<string, unknown>;
  return m.internal === true || m.voiceOrigin === "call";
}
