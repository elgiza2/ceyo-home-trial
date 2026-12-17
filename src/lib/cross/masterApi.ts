/**
 * Master API contract (Ceyo ⇄ Shodi server-to-server). Pure helpers only:
 * no secret values, no I/O. The master key itself lives exclusively in
 * server env/pool (`CEYO_MASTER_API_KEY` on Ceyo, same name on the Shodi
 * proxy) and is never sent to any app or chat. Contract:
 * docs/cross-shodi-master-api.md
 */
import { createHash, timingSafeEqual } from "node:crypto";

export const MASTER_KEY_HEADER = "x-ceyo-master-key";
export const MASTER_USER_TOKEN_HEADER = "x-ceyo-user-token";
export const MASTER_MIN_KEY_LENGTH = 32;
export const MASTER_MAX_MESSAGE_CHARS = 8_000;

export type MasterAction = "health" | "entitlement" | "agent";

export type MasterRequest =
  | { action: "health" }
  | { action: "entitlement" }
  | {
      action: "agent";
      message: string;
      conversationId?: string;
      clientMessageId?: string;
      timeZone?: string;
    };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Constant-time compare via digests, so length never leaks either. */
export function masterKeyMatches(provided: string, expected: string): boolean {
  if (!provided || !expected || expected.length < MASTER_MIN_KEY_LENGTH) return false;
  const a = createHash("sha256").update(provided).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export function parseMasterRequest(body: unknown): MasterRequest | null {
  if (!body || typeof body !== "object") return null;
  const b = body as Record<string, unknown>;
  if (b.action === "health") return { action: "health" };
  if (b.action === "entitlement") return { action: "entitlement" };
  if (b.action !== "agent") return null;
  const message = typeof b.message === "string" ? b.message.trim() : "";
  if (!message || message.length > MASTER_MAX_MESSAGE_CHARS) return null;
  const conversationId = typeof b.conversationId === "string" ? b.conversationId.trim() : "";
  if (conversationId && !UUID_RE.test(conversationId)) return null;
  const clientMessageId = typeof b.clientMessageId === "string" ? b.clientMessageId.trim() : "";
  if (clientMessageId && !UUID_RE.test(clientMessageId)) return null;
  const timeZone = typeof b.timeZone === "string" ? b.timeZone.trim().slice(0, 64) : "";
  return {
    action: "agent",
    message,
    ...(conversationId ? { conversationId } : {}),
    ...(clientMessageId ? { clientMessageId } : {}),
    ...(timeZone ? { timeZone } : {}),
  };
}

/** Tool names actually used, from loop events — names only, never results. */
export function masterToolsUsed(events: Array<Record<string, unknown>>): string[] {
  const names = new Set<string>();
  for (const e of events) {
    if (e?.type !== "agent.tool_result") continue;
    const part = e.part as Record<string, unknown> | undefined;
    if (typeof part?.tool_name === "string" && part.tool_name) names.add(part.tool_name);
  }
  return [...names].slice(0, 40);
}
