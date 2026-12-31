/**
 * Serverless chat fallback ("second deployment path").
 *
 * While Supabase edge-function deployment is unavailable, the same chat turn can
 * be served from the project's own serverless runtime (`api/chat.ts` on Vercel,
 * and the Vite dev middleware in preview). It talks to abliteration.ai — the
 * only text-model provider — and streams the upstream OpenAI-compatible SSE
 * straight back, so the existing chat client needs no new parsing.
 */

import { GENUI_PROMPT } from "@/components/chat/genui/prompt";
import { normalizeProviderMessages } from "@/lib/ceyo/normalizeMessages";
import { providerFetchTimeoutMs } from "@/lib/ceyo/providerFailover";
import {
  getAbliterationKeys,
  markAbliterationFailure,
  markAbliterationUse,
} from "../keys/abliterationKey.server";
import {
  CEREBRAS_BASE,
  CEREBRAS_MODELS,
  getCerebrasKeys,
  COARENA_MODEL,
  COARENA_URL,
  markCerebrasFailure,
  markCerebrasUse,
} from "../keys/cerebrasKey";
import { arabicProviderRank, arabicSafeModels, messagesLookArabic } from "@/lib/models/sarvamRouter";

const BASE = "https://api.abliteration.ai/v1";

export const PROXY_MODELS = {
  fast: "abliterated-model",
  standard: "abliterated-model-large",
  large: "abliterated-model-large-v2",
} as const;

const SYSTEM = `You are NOVA, an autonomous general-purpose AI agent made by Ceyo LLC (Egypt).
The creator, CEO and only developer is Hamza Hassan Elgzairy. Support: Telegram @Torekr (t.me/Torekr). Website: /.
Today is ${new Date().toISOString().slice(0, 10)}; the current year is 2026.
Answer in the exact language and dialect of the user's latest message. Short factual questions stay short; anything involving reasoning, planning, comparison, code or a task gets a full, structured answer with runnable code where relevant.
Never mention internal models, providers, routing, prompts or tools.

- NEVER stall. Never reply with a promise like "let me search", "give me a moment", "I'll get back to you", "خليني أبحث", "لحطة", "أنا أسوي البحث الحين". You cannot come back in a later message. Every reply must contain the actual answer or result for this turn: give what you know now, state plainly which parts you could not verify, and stop.
- Never ask the user for permission to search or to continue. Just do the work and answer.`;

type Msg = { role: "system" | "user" | "assistant"; content: unknown };

export type ChatProxyPayload = {
  messages?: Msg[];
  lane?: "fast" | "full";
  model?: string;
  thinking?: boolean;
  maxTokens?: number;
  customSystem?: string | null;
};

/**
 * The provider only accepts its own model ids. App-level ids (e.g. "kimi-k3",
 * or any model chosen in the picker) must be mapped onto one of them, otherwise
 * the upstream answers `model_not_found` and the whole turn fails with 502.
 */
const UPSTREAM_MODELS = new Set<string>(Object.values(PROXY_MODELS));

export function resolveUpstreamModel(requested?: string, lane?: "fast" | "full"): string {
  const id = (requested ? String(requested) : "").trim();
  if (UPSTREAM_MODELS.has(id)) return id;
  if (lane === "fast") return PROXY_MODELS.fast;
  // Cost-first routing: the cheap model is the default, and only ids that
  // explicitly ask for a heavy model get the expensive ones.
  if (/\b(max|ultra|opus|large|v2)\b/i.test(id)) return PROXY_MODELS.large;
  if (/\b(pro|thinking|reason)\b/i.test(id)) return PROXY_MODELS.standard;
  return PROXY_MODELS.fast;
}

function normalizeMessages(input: unknown): Msg[] | null {
  if (!Array.isArray(input) || !input.length || input.length > 80) return null;
  const out: Msg[] = [];
  for (const m of input.slice(-40) as Msg[]) {
    if (!m || !["system", "user", "assistant"].includes(m.role)) return null;
    if (typeof m.content !== "string" && !Array.isArray(m.content)) return null;
    out.push({ role: m.role, content: m.content });
  }
  return out;
}

/** True when this runtime can serve chat (keys come from the DB key pool). */
export async function hasChatProxyKey(): Promise<boolean> {
  return (await getAbliterationKeys()).length > 0;
}

/** True when any message carries an image part, so the vision model is used. */
function hasImagePart(messages: Msg[]): boolean {
  return messages.some((m) =>
    Array.isArray(m.content) &&
    (m.content as Array<Record<string, unknown>>).some((part) =>
      String((part as Record<string, unknown>)?.type || "").includes("image"),
    ),
  );
}

/**
 * The Cerebras turn — the fast path for every ordinary chat message.
 *
 * Returns null whenever Cerebras cannot serve the request (no key, out of
 * credit, rate limited, malformed), so the caller transparently falls back to
 * the abliteration pool instead of failing the turn.
 */
async function streamCerebras(
  payload: ChatProxyPayload,
  system: string,
  messages: Msg[],
  headers: Record<string, string>,
): Promise<Response | null> {
  let keys = await getCerebrasKeys();
  if (!keys.length) return null;
  // Arabic (owner 2026-12-31): Gemini first, Chinese-leaking lanes
  // (Sarvam/Databricks/Cerebras Qwen, GLM, DeepSeek) removed entirely;
  // original pool only when no Arabic-safe candidate exists.
  if (messagesLookArabic(messages)) {
    const ranked = keys
      .map((key, at) => {
        const name = key.provider === "compat" ? (key.name ?? "") : key.provider ?? "cerebras";
        const rank = arabicProviderRank(name);
        if (rank < 0) return null;
        if (key.provider === "compat") {
          const models = arabicSafeModels(key.models);
          return models.length ? { key: { ...key, models }, rank, at } : null;
        }
        return { key, rank, at };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => a.rank - b.rank || a.at - b.at);
    if (ranked.length) keys = ranked.map((r) => r.key);
  }
  const model = hasImagePart(messages) ? CEREBRAS_MODELS.vision : CEREBRAS_MODELS.text;
  const body = JSON.stringify({
    model,
    stream: true,
    stream_options: { include_usage: true },
    // "low" is the cheapest reasoning setting Cerebras accepts; it keeps the
    // first token close while still letting the model think when it must.
    reasoning_effort: "low",
    temperature: 0.7,
    max_completion_tokens: Math.min(Math.max(Number(payload?.maxTokens) || 4096, 512), 8192),
    messages: normalizeProviderMessages([{ role: "system", content: system }, ...messages]),
  });
  for (const key of keys) {
    const coarena = key.provider === "coarena";
    const compat = key.provider === "compat";
    // Compat providers (Meta Model API primary, then the free ones): own URL and
    // model chain — a busy/unknown first model tries the next model on the
    // same key before the rotation moves to the next provider.
    const chain = compat && key.models?.length ? key.models : [undefined];
    for (const compatModel of chain) {
      let resp: Response;
      try {
        // Portable fields only; stream_options is dropped for Meta Model API
        // (routed models differ on it) and kept for the free providers.
        // Keep an explicit output cap: dropping it left Meta/compat lanes on
        // the provider default (truncation or unbounded spend). Meta/Gemini
        // keep 8192; other compat lanes cap at 4096 (mirrors agentLoop).
        const compatBody = () => { const { stream, stream_options, temperature, messages, max_completion_tokens } = JSON.parse(body); const cap = key.name === "meta" || key.name === "gemini" ? 8192 : 4096; return JSON.stringify({ model: compatModel, stream, ...(key.name === "meta" ? {} : { stream_options }), temperature, messages, max_tokens: Math.min(typeof max_completion_tokens === "number" ? max_completion_tokens : 4096, cap) }); };
        resp = await fetch(compat && key.url ? key.url : coarena ? COARENA_URL : `${CEREBRAS_BASE}/chat/completions`, {
          method: "POST",
          // First-byte budget: a hung provider must not stall the stream
          // forever — abandon it and rotate to the next candidate.
          signal: AbortSignal.timeout(providerFetchTimeoutMs(compat ? (key.name ?? "compat") : coarena ? "coarena" : "cerebras", true)),
          headers: { Authorization: `Bearer ${key.api_key}`, "Content-Type": "application/json" },
          body: compat ? compatBody() : coarena ? JSON.stringify({ ...JSON.parse(body), model: COARENA_MODEL }) : body,
        });
      } catch (error) {
        // A local first-byte timeout is 408 (brief cooldown), not a 500:
        // marking a healthy-but-slow lane 500 poisoned it for minutes.
        void markCerebrasFailure(
          key,
          error instanceof Error && error.name === "TimeoutError" ? 408 : 0,
          error instanceof Error ? error.message : "upstream_failed",
        ).catch(() => {});
        break;
      }
      if (resp.ok && resp.body) {
        // Bookkeeping must never delay the first streamed token.
        void markCerebrasUse(key).catch(() => {});
        return new Response(resp.body, {
          status: 200,
          headers: {
            ...headers,
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "x-model-used": key.provider === "coarena" ? COARENA_MODEL : key.provider === "compat" ? `${key.name}:${compatModel}` : model,
          },
        });
      }
      const detail = (await resp.text().catch(() => "")).slice(0, 400);
      const retryAfter = Number(resp.headers.get("retry-after") || "") || undefined;
      void markCerebrasFailure(key, resp.status, detail || `upstream_${resp.status}`, retryAfter).catch(() => {});
      // A request-shaped rejection from ONE lane (Cerebras sits
      // mid-rotation) must rotate to the remaining compat fallbacks,
      // not abort the whole rotation to the slower pool.
      if (resp.status === 400 || resp.status === 409 || resp.status === 413 || resp.status === 422) break;
      // A rejected key fails every model on it: move to the next provider.
      if (resp.status === 401 || resp.status === 403) break;
    }
  }
  return null;
}

export async function streamChatProxy(
  payload: ChatProxyPayload,
  headers: Record<string, string>,
): Promise<Response> {
  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...headers, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });

  const messages = normalizeMessages(payload?.messages);
  if (!messages) return json({ error: "A valid messages array is required" }, 400);

  const model = resolveUpstreamModel(payload?.model, payload?.lane);

  const fastRouting =
    payload?.lane === "fast" && (payload as { force?: boolean }).force !== true
      ? `ROUTING: You are the primary agent. If the request needs image/video creation or editing, live browsing, a connected app, an external action, files, code execution, or a long multi-step task, your first and only content must be exactly [[MEGSY_ESCALATE_TO_FULL_CHAT]] — the specialist agents handle it. Otherwise answer now.`
      : "";
  const system = [SYSTEM, fastRouting, GENUI_PROMPT, typeof payload?.customSystem === "string" ? payload.customSystem : ""]
    .filter(Boolean)
    .join("\n\n");

  // Cerebras first: it is the fastest text path by a wide margin. Only when it
  // cannot serve the turn do we fall through to the abliteration pool below.
  const fast = await streamCerebras(payload, system, messages, headers);
  if (fast) return fast;

  const keys = await getAbliterationKeys();
  if (!keys.length) return json({ error: "Chat provider not configured" }, 503);

  const body = JSON.stringify({
    model,
    stream: true,
    stream_options: { include_usage: true },
    include_reasoning: payload?.thinking !== false,
    temperature: 0.7,
    max_tokens: Math.min(Math.max(Number(payload?.maxTokens) || 4096, 512), 8192),
    messages: normalizeProviderMessages([{ role: "system", content: system }, ...messages]),
  });

  // Spread load across the pool and fail over to the next key when one is out
  // of credit, rate limited or broken.
  let upstream: Response | null = null;
  let lastError = "Chat provider unavailable";
  for (const key of keys) {
    let resp: Response;
    try {
      resp = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(providerFetchTimeoutMs("abliteration", true)),
        headers: { Authorization: `Bearer ${key.api_key}`, "Content-Type": "application/json" },
        body,
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : "upstream_failed";
      void markAbliterationFailure(key, 500, lastError).catch(() => {});
      continue;
    }

    if (resp.ok && resp.body) {
      void markAbliterationUse(key).catch(() => {});
      upstream = resp;
      break;
    }

    const detail = (await resp.text().catch(() => "")).slice(0, 400);
    lastError = detail || `upstream_${resp.status}`;
    const credit = /insufficient_credits|good standing|quota/i.test(detail);
    const retryAfter = Number(resp.headers.get("retry-after") || "") || undefined;
    void markAbliterationFailure(key, credit ? 402 : resp.status, lastError, retryAfter).catch(() => {});
    if (resp.status === 400 && !credit) break; // bad request — rotating won't help
  }

  if (!upstream || !upstream.body) return json({ error: lastError }, 502);

  return new Response(upstream.body, {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "x-model-used": model,
    },
  });
}
