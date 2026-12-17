/** @doc Server-only Crusoe Nemotron 3.5 Decision. Decision maker ONLY:
 *  scores defined options, never generates chat text / never in chat pool.
 *  Key: provider_api_keys pool "crusoe" or CRUSOE_API_KEY env. Fail-soft null. */
import { getProviderKeyChoice, isKeyFailure, markProviderKeyFailed, markProviderKeyOk } from "@/lib/keys/providerKey.server";

export const CRUSOE_DECISION_MODEL = "nvidia/nemotron-3.5-decision";
export type DecisionOption = { id: string; label: string };
export type DecisionResult = { choice: string; scores: Record<string, number>; confidence: number };

export function parseDecision(content: unknown, options: DecisionOption[]): DecisionResult | null {
  let j: any = content;
  if (typeof content === "string") { try { j = JSON.parse(content); } catch { return null; } }
  const raw = j?.scores ?? j?.probabilities ?? j?.options ?? j;
  if (!raw || typeof raw !== "object") return null;
  const scores: Record<string, number> = {};
  for (const o of options) {
    const v = Array.isArray(raw) ? raw.find((x: any) => x?.id === o.id || x?.option === o.id)?.score ?? raw.find((x: any) => x?.id === o.id)?.probability : raw[o.id];
    if (typeof v === "number" && Number.isFinite(v)) scores[o.id] = Math.min(1, Math.max(0, v));
  }
  const entries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (!entries.length) return null;
  const choice = typeof j?.choice === "string" && scores[j.choice] !== undefined ? j.choice : entries[0][0];
  return { choice, scores, confidence: scores[choice] ?? entries[0][1] };
}

export async function crusoeDecide(evidence: string, question: string, options: DecisionOption[], opts: { timeoutMs?: number; minConfidence?: number } = {}): Promise<DecisionResult | null> {
  if (!evidence.trim() || options.length < 2 || options.length > 256) return null;
  const tried: string[] = [];
  for (let a = 0; a < 2; a++) {
    let choice: any = null;
    try { choice = await getProviderKeyChoice("crusoe" as any, tried); } catch { return null; }
    if (!choice?.key) return null;
    tried.push(choice.key);
    const c = new AbortController(); const t = setTimeout(() => c.abort(), opts.timeoutMs ?? 8000);
    try {
      const r = await fetch("https://api.inference.crusoecloud.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${choice.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model: CRUSOE_DECISION_MODEL, temperature: 0, messages: [
          { role: "system", content: "You are a decision model. Score ONLY the defined options from the evidence. Return JSON only: {\"choice\":\"<id>\",\"scores\":{\"<id>\":0.0}} with probabilities summing to 1. No other text." },
          { role: "user", content: JSON.stringify({ evidence: evidence.slice(0, 120000), question, options }) },
        ] }),
        signal: c.signal,
      });
      const text = await r.text();
      if (!r.ok) { if (isKeyFailure(r.status)) { await markProviderKeyFailed("crusoe" as any, choice.key, r.status, text.slice(0, 200)).catch(() => undefined); continue; } return null; }
      let j: any; try { j = JSON.parse(text); } catch { return null; }
      await markProviderKeyOk("crusoe" as any, choice.key).catch(() => undefined);
      const result = parseDecision(j?.choices?.[0]?.message?.content ?? j, options);
      if (!result || result.confidence < (opts.minConfidence ?? 0)) return null;
      return result;
    } catch { return null; } finally { clearTimeout(t); }
  }
  return null;
}
