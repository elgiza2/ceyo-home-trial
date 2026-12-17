/** Connect your existing Codex / Claude / Antigravity / OpenCode account.
 *  The user pastes their own API key once (secure entry, stored encrypted server-side,
 *  never shown again); their bot then runs on their account/quota instead of Ceyo's.
 *  Antigravity = Google Gemini key, OpenCode = any OpenAI-compatible endpoint. */
export type ByokProvider = "codex" | "claude" | "antigravity" | "opencode";
export interface ByokConfig { provider: ByokProvider; baseUrl: string; model: string; keyHint: string; }
export const BYOK_PROVIDERS: Record<ByokProvider, { label: string; baseUrl: string; defaultModel: string; keyPattern: RegExp; help: string }> = {
  codex: { label: "Codex (OpenAI)", baseUrl: "https://api.openai.com/v1", defaultModel: "gpt-5-codex", keyPattern: /^sk-[A-Za-z0-9_-]{20,}$/, help: "Paste your OpenAI API key from platform.openai.com" },
  claude: { label: "Claude (Anthropic)", baseUrl: "https://api.anthropic.com/v1", defaultModel: "claude-sonnet-4-5", keyPattern: /^sk-ant-[A-Za-z0-9_-]{20,}$/, help: "Paste your Anthropic API key from console.anthropic.com" },
  antigravity: { label: "Antigravity (Google Gemini)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", defaultModel: "gemini-2.5-pro", keyPattern: /^AIza[A-Za-z0-9_-]{30,}$/, help: "Paste your Gemini API key from aistudio.google.com" },
  opencode: { label: "OpenCode (OpenAI-compatible)", baseUrl: "", defaultModel: "", keyPattern: /^\S{8,}$/, help: "Paste your key and endpoint from your OpenCode provider" },
};
export function validateByok(provider: ByokProvider, key: string, opts: { baseUrl?: string; model?: string } = {}): { ok: boolean; errors: string[]; config?: ByokConfig } {
  const p = BYOK_PROVIDERS[provider];
  if (!p) return { ok: false, errors: ["Unknown provider"] };
  const errors: string[] = [];
  if (!p.keyPattern.test(String(key ?? "").trim())) errors.push(`That does not look like a ${p.label} key`);
  const baseUrl = (opts.baseUrl ?? p.baseUrl).trim();
  if (!/^https:\/\//.test(baseUrl)) errors.push("Endpoint must be an https URL");
  if (errors.length) return { ok: false, errors };
  return { ok: true, errors, config: { provider, baseUrl, model: opts.model ?? p.defaultModel, keyHint: `…${key.trim().slice(-4)}` } };
}
/** Routing: user's connected account first, Ceyo pool as fallback only if they allow it. */
export function routeOrder(connected: ByokProvider[], allowFallback: boolean): string[] {
  return [...connected, ...(allowFallback ? ["ceyo-pool"] : [])];
}
