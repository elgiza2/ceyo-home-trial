import { CEREBRAS_MODELS, getCerebrasFallbackKeys, getCerebrasKeys } from "@/lib/keys/cerebrasKey";
import { cerebrasRequest, type ProviderInfo } from "./agentLoop.server";
import { promiseTimeout } from "./promiseTimeout";

export const CHAT_MAX_WAIT_MS = 60_000;
/** Headers arriving does not bound the body: a provider trickling its
 *  non-streaming JSON used to hang summary/checkpoint callers forever
 *  (the fetch timeout only covers time-to-headers). */
export const COMPLETION_BODY_TIMEOUT_MS = 30_000;

export type CerebrasCompletion = {
  choices: Array<{
    finish_reason?: string | null;
    message: {
      content?: string | null;
      refusal?: string | null;
    };
  }>;
};

/** Route every text completion through the shared Cerebras key pool. */
export async function requestCerebrasChatCompletion(
  body: Record<string, unknown>,
  signal: AbortSignal,
  coarenaModels?: string[],
  fallbackOnly = false,
  onProvider?: (info: ProviderInfo) => void,
  excludeProviders?: ReadonlySet<string>,
  sarvamRole?: import("@/lib/models/modelRouter").ModelRole,
): Promise<Response> {
  // fallbackOnly: skip CoArena and use the Cerebras keys when any exist (retry of an empty reply).
  // Key-pool lookup is a Supabase query with no timeout of its own: a hung
  // pool must fail the reply fast with a clear note, never stall it silently.
  const allKeys = await promiseTimeout(
    (async () => {
      const fallback = fallbackOnly ? await getCerebrasFallbackKeys() : [];
      return fallback.length ? fallback : getCerebrasKeys();
    })(),
    8_000,
    "AI key lookup timed out after 8s",
  );
  // Providers that already returned an empty 200 this run are skipped so the
  // retry lands on a DIFFERENT provider (empty counted as success before, so
  // rotation never happened). If exclusion would empty the pool, keep it.
  const kept = excludeProviders?.size
    ? allKeys.filter((k) => !excludeProviders.has(k.name ?? k.provider ?? "cerebras"))
    : allKeys;
  const keys = kept.length ? kept : allKeys;
  // A live chat must not sit silently for minutes on a rate limit: give up after a minute with a clear message.
  return cerebrasRequest(keys, JSON.stringify({ ...body, model: CEREBRAS_MODELS.text }), signal, CHAT_MAX_WAIT_MS, undefined, coarenaModels, onProvider, sarvamRole);
}

export async function generateCerebrasChatCompletion(
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>,
  signal: AbortSignal,
): Promise<CerebrasCompletion> {
  const response = await requestCerebrasChatCompletion(
    { messages, stream: false, reasoning_effort: "low" },
    signal,
  );
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new Error(`Cerebras completion failed (${response.status})`);
  }
  try {
    return (await promiseTimeout(response.json(), COMPLETION_BODY_TIMEOUT_MS, "Cerebras completion body timed out")) as CerebrasCompletion;
  } catch (error) {
    await response.body?.cancel().catch(() => {});
    throw error;
  }
}
