/** @doc Server-only loader for the model key pool — every text provider.
 *
 *  Keys live in the shared `provider_api_keys` pool; environment variables
 *  are only a fallback so a deploy can be brought up before rows exist.
 *  Adding a key is a data change, never a code change: insert a pool row
 *  with a known provider name (sarvam, meta, coarena, cerebras, gemini, groq,
 *  openrouter, mistral, github, cloudflare, zai, megsy, deepseek, openai,
 *  xai, together, fireworks, sambanova, nvidia, huggingface, kilo, llm7,
 *  pollinations) and it joins the rotation. Megsy also needs
 *  a pool row provider="megsy_api_base" (or MEGSY_API_BASE env) before serving.
 *  Cloudflare Workers AI also needs the account id in
 *  CEYO_CLOUDFLARE_ACCOUNT_ID (or CLOUDFLARE_ACCOUNT_ID); without it the
 *  provider is skipped cleanly and never blocks the others.
 *  A brand-new OpenAI-compatible source needs no code either: describe it
 *  in CEYO_COMPAT_PROVIDERS (JSON array of {name,url,models,env?}) and
 *  add pool rows (or the named env var) under that name.
 *
 *  Candidates are health-ordered (providerFailover.ts): healthy first
 *  (Meta primary, then round-robin across provider groups, keys
 *  least-recently-used first), half-open probes next, cooling keys as a
 *  bounded last resort so a request probes instead of dying. Failures
 *  open a per-key circuit breaker in the pool columns (failure_count /
 *  cooldown_until / last_error); success resets it. Env-only keys keep
 *  the same breaker state in process memory.
 *  Never import this from client code.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cooldownMsForStatus, distributeCandidates, healthBucket } from "../ceyo/providerFailover";
import { providerTier } from "../models/modelRouter";
import { cachedSecret, poolSecret } from "./secrets.server";

export interface CerebrasKey {
  id: string;
  table: "provider_api_keys" | "env";
  api_key: string;
  failure_count: number;
  /** Set for CoArena keys: requests go to this endpoint with this model instead of Cerebras. */
  provider?: "coarena" | "cerebras" | "compat";
  /** For "compat" keys: the OpenAI-compatible endpoint and the models to try on it, in order. */
  url?: string;
  models?: string[];
  /** For "compat" keys: which provider this is (meta, gemini, groq…), for routing/logs. */
  name?: string;
  /** Pool health metadata (never key material), when the row carries it. */
  last_used_at?: string | null;
  cooldown_until?: string | null;
}

/**
 * OpenAI-compatible providers. Meta Model API is the PRIMARY provider (owner order
 * 2026-12-12): its keys are tried before CoArena, Cerebras and the free
 * providers whenever healthy, and every failure falls through to them. The
 * rest are fallbacks, so one provider being down, rate limited or out of
 * quota moves the reply to the next one at once.
 * Keys come from `provider_api_keys` rows with this provider name, or from the env var.
 * Models can be overridden per provider with <NAME>_MODELS (comma separated)
 * and the endpoint with <NAME>_URL.
 * Gemini leads the free ones with the flash-lite models: on the free tier they
 * carry far higher daily quotas than flash (500 vs 20 requests/day), so a
 * quota-dead pool still gets answered instead of dying on the second model.
 * Providers after github are code-supported but need a key from the owner
 * (pool row or env var) before they can serve anything.
 */
export const PRIMARY_PROVIDER_NAME = "sarvam";
export const META_URL = "https://api.meta.ai/v1/chat/completions";
export const SARVAM_URL = "https://api.sarvam.ai/v2/chat/completions";
/**
 * Cheapest-first Meta chain (owner order 2026-12-21: cheapest and best).
 * The training-data Contributor variants (muse-spark-*-contributor,
 * $0.10/$0.20 per 1M) were removed from Model API on 2026-12-16 and
 * requests to them fail, so the trial model is Muse Ember 1.1 instead:
 * $0.07 input / $0.002 cached / $0.35 output per 1M, 1M context, tool
 * calling, Meta's recommended efficient agentic model — ~18x cheaper
 * input and ~12x cheaper output than Spark. Spark 1.3 stays second on
 * the same key, so an Ember failure/rate-limit falls through to the
 * stronger model before leaving Meta. Override with META_MODELS env.
 */
export const META_MODELS = ["muse-ember-1.1", "muse-spark-1.3"] as const;
export const FREE_PROVIDERS = [
  // Sarvam is primary when a platform pool row or SARVAM_API_KEY exists.
  // Pool first (provider_api_keys.provider = "sarvam"), env fallback. Never a VITE_ var.
  { name: "databricks", url: "https://dbc-e2e4594a-1f5f.cloud.databricks.com/serving-endpoints/chat/completions", env: "DATABRICKS_API_KEY", models: ["databricks-qwen3-next-80b-a3b-instruct", "databricks-qwen3-5-122b-a10b"] },   { name: "sarvam", url: SARVAM_URL, env: "SARVAM_API_KEY", models: ["sarvam-105b", "glm5.3-flash", "deepseekv4.1-flash-1214"] },
  { name: "meta", url: META_URL, env: "META_API_KEY", models: [...META_MODELS] },
  { name: "gemini", url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", env: "GEMINI_API_KEY", models: ["gemini-3.1-flash-lite", "gemini-2.5-flash-lite"] },
  { name: "groq", url: "https://api.groq.com/openai/v1/chat/completions", env: "GROQ_API_KEY", models: ["openai/gpt-oss-120b", "openai/gpt-oss-20b"] },
  { name: "openrouter", url: "https://openrouter.ai/api/v1/chat/completions", env: "OPENROUTER_API_KEY", models: ["openrouter/free"] },
  { name: "mistral", url: "https://api.mistral.ai/v1/chat/completions", env: "MISTRAL_API_KEY", models: ["mistral-medium-latest", "mistral-small-latest"] },
  { name: "github", url: "https://models.github.ai/inference/chat/completions", env: "GITHUB_MODELS_TOKEN", models: ["openai/gpt-4.1", "openai/gpt-4.1-mini"] },
  // Workers AI: daily-renewing free neurons. The {account_id} placeholder is
  // filled from CEYO_CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_ACCOUNT_ID at request
  // time (providerUrl); token from pool rows provider="cloudflare" or
  // CLOUDFLARE_API_TOKEN. No account id = provider skipped, never an error.
  { name: "cloudflare", url: "https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1/chat/completions", env: "CLOUDFLARE_API_TOKEN", models: ["@cf/meta/llama-3.3-70b-instruct-fp8-fast", "@cf/meta/llama-3.1-8b-instruct-fast"] },
  // Z.AI GLM Flash models are $0 on the general API (rate limits unpublished).
  { name: "zai", url: "https://api.z.ai/api/paas/v4/chat/completions", env: "ZAI_API_KEY", models: ["glm-4.7-flash", "glm-4.5-flash"] },
  // Megsy (owner's own platform) placeholder: inactive until MEGSY_API_BASE
  // is set AND a key exists (MEGSY_API_KEY env or a pool row provider="megsy").
  // MEGSY_API_BASE may be a base (…/v1) or a full …/chat/completions URL;
  // models come from MEGSY_MODELS, defaulting to "megsy" until confirmed.
  { name: "megsy", url: "", env: "MEGSY_API_KEY", models: ["megsy"] },
  { name: "deepseek", url: "https://api.deepseek.com/chat/completions", env: "DEEPSEEK_API_KEY", models: ["deepseek-chat"] },
  { name: "openai", url: "https://api.openai.com/v1/chat/completions", env: "OPENAI_API_KEY", models: ["gpt-4o-mini"] },
  { name: "xai", url: "https://api.x.ai/v1/chat/completions", env: "XAI_API_KEY", models: ["grok-3-mini"] },
  { name: "together", url: "https://api.together.xyz/v1/chat/completions", env: "TOGETHER_API_KEY", models: ["meta-llama/Llama-3.3-70B-Instruct-Turbo"] },
  { name: "fireworks", url: "https://api.fireworks.ai/inference/v1/chat/completions", env: "FIREWORKS_API_KEY", models: ["accounts/fireworks/models/llama-v3p3-70b-instruct"] },
  { name: "sambanova", url: "https://api.sambanova.ai/v1/chat/completions", env: "SAMBANOVA_API_KEY", models: ["Meta-Llama-3.3-70B-Instruct"] },
  { name: "nvidia", url: "https://integrate.api.nvidia.com/v1/chat/completions", env: "NVIDIA_API_KEY", models: ["meta/llama-3.3-70b-instruct"] },
  { name: "huggingface", url: "https://router.huggingface.co/v1/chat/completions", env: "HUGGINGFACE_API_KEY", models: ["meta-llama/Llama-3.3-70B-Instruct"] },
  // Keyless last-resort lanes (verified Dec 2026, NOT unlimited): DISABLED
  // by default. Anonymous upstream services may log prompts or train on
  // them, so full conversations, memories and integration results must
  // never be routed there silently. The owner may explicitly opt in with
  // CEYO_ENABLE_KEYLESS=1 after accepting that privacy tradeoff; a real
  // configured key always replaces the synthetic bearer. Kilo free router:
  // 200 req/hour per IP. LLM7 anonymous: ~10 req/min, 60/hour, 500K
  // tokens/day on turbo models. Pollinations classic: 1 text request per
  // 45s per IP, 100/day, ~16K-char prompts. CEYO_DISABLE_KEYLESS=1 or
  // <NAME>_DISABLE=1 always wins over the opt-in.
  { name: "kilo", url: "https://api.kilo.ai/api/gateway/chat/completions", env: "KILO_API_KEY", models: ["kilo-auto/free", "nvidia/nemotron-3-ultra-550b-a55b:free"], keyless: true },
  { name: "llm7", url: "https://api.llm7.io/v1/chat/completions", env: "LLM7_API_KEY", models: ["gpt-oss", "minimax-m2.7", "codestral-latest"], keyless: true },
  { name: "pollinations", url: "https://text.pollinations.ai/openai/chat/completions", env: "POLLINATIONS_API_KEY", models: ["gpt-oss-20b", "openai-fast"], keyless: true },
] as const;

/** Anonymous keyless lanes are opt-in only (prompts may be logged upstream). */
export function keylessEnabled(name: string): boolean {
  if (process.env.CEYO_DISABLE_KEYLESS === "1") return false;
  if (process.env[`${name.toUpperCase()}_DISABLE`] === "1") return false;
  return process.env.CEYO_ENABLE_KEYLESS === "1";
}

export interface CompatProviderDef {
  name: string;
  url: string;
  env: string;
  models: string[];
  /** Anonymous lane: serve with a synthetic bearer when no key is configured. */
  keyless?: boolean;
}

/**
 * Generic OpenAI-compatible sources from CEYO_COMPAT_PROVIDERS, e.g.
 * [{"name":"myhost","url":"https://…/v1/chat/completions",
 *   "models":["model-a"],"env":"MYHOST_API_KEY"}]
 * Pool rows with provider="myhost" (or that env var) then work with no
 * code change. Invalid entries are ignored, never fatal; a generic entry
 * cannot shadow a known provider name.
 */
export function genericCompatProviders(): CompatProviderDef[] {
  const raw = (process.env.CEYO_COMPAT_PROVIDERS || "").trim();
  if (!raw) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  const known = new Set<string>(FREE_PROVIDERS.map((p) => p.name));
  const out: CompatProviderDef[] = [];
  for (const entry of parsed) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const name = typeof e.name === "string" ? e.name.trim().toLowerCase() : "";
    const url = typeof e.url === "string" ? e.url.trim() : "";
    const models = Array.isArray(e.models)
      ? e.models.map((m) => String(m).trim()).filter(Boolean)
      : typeof e.model === "string" && e.model.trim() ? [e.model.trim()] : [];
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(name) || known.has(name) || out.some((p) => p.name === name)) continue;
    if (!url.startsWith("https://") || !models.length) continue;
    const env = typeof e.env === "string" && /^[A-Z][A-Z0-9_]*$/.test(e.env.trim())
      ? e.env.trim()
      : `${name.toUpperCase().replace(/[^A-Z0-9]/g, "_")}_API_KEY`;
    out.push({ name, url, env, models });
  }
  return out;
}

/** Every compat provider the code can route to right now (known + generic). */
export function allCompatProviders(): CompatProviderDef[] {
  return [
    ...FREE_PROVIDERS.map((p) => ({ name: p.name, url: p.url, env: p.env, models: [...p.models], keyless: "keyless" in p && p.keyless === true })),
    ...genericCompatProviders(),
  ];
}

/** Provider names a pool row can use today without a code change. */
export const SUPPORTED_PROVIDER_NAMES = [
  "sarvam", "meta", "coarena", "cerebras",
  ...FREE_PROVIDERS.map((p) => p.name).filter((n) => n !== "meta" && n !== "sarvam"),
] as const;

/** Env vars may hold several keys, comma separated; each is its own pool entry.
 *  Sending the whole "k1,k2" string as one Bearer token just 401s. */
export function envKeys(name: string): string[] {
  return [...new Set((process.env[name] || "").split(",").map((k) => k.trim()).filter(Boolean))];
}

function providerModels(p: CompatProviderDef): string[] {
  const override = (process.env[`${p.name.toUpperCase()}_MODELS`] || "").split(",").map((m) => m.trim()).filter(Boolean);
  return override.length ? override : [...p.models];
}

/** Cloudflare account id for Workers AI (not a secret, but env-only config). */
export function cloudflareAccountId(): string {
  const id = (cachedSecret("CEYO_CLOUDFLARE_ACCOUNT_ID") || cachedSecret("CLOUDFLARE_ACCOUNT_ID") || "").trim();
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : "";
}

/**
 * Resolved endpoint for a provider, or "" when it cannot serve right now
 * (Cloudflare without an account id) — callers skip "" cleanly so a
 * half-configured provider never breaks the rotation. A <NAME>_URL
 * override still wins, including for Cloudflare.
 */
function providerUrl(p: CompatProviderDef): string {
  const override = (process.env[`${p.name.toUpperCase()}_URL`] || "").trim();
  if (override.startsWith("https://")) return override;
  if (p.name === "megsy") {
    // Placeholder lane: no base configured = provider does not exist yet.
    const base = (cachedSecret("MEGSY_API_BASE") || "").trim().replace(/\/+$/, "");
    if (!base.startsWith("https://")) return "";
    return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  }
  if (p.name === "cloudflare") {
    const accountId = cloudflareAccountId();
    return accountId ? p.url.replace("{account_id}", accountId) : "";
  }
  return p.url;
}

/** Extra env vars accepted for a provider's token, beyond its primary env. */
const EXTRA_TOKEN_ENVS: Record<string, string[]> = {
  meta: ["MODEL_API_KEY"],
  cloudflare: ["CEYO_CLOUDFLARE_API_TOKEN", "CLOUDFLARE_API_KEY"],
};

/**
 * Breaker state for env-only keys (no pool row to persist to). Without
 * this a dead env key was retried first on every request forever.
 * Process-local: serverless instances each learn independently, which
 * still bounds the damage to one probe per instance per cooldown.
 */
const envHealth = new Map<string, { failures: number; cooldownUntil: number; lastUsedAt: number }>();
function envKeyHealth(id: string): Partial<CerebrasKey> {
  const h = envHealth.get(id);
  if (!h) return {};
  return {
    failure_count: h.failures,
    ...(h.cooldownUntil > Date.now() ? { cooldown_until: new Date(h.cooldownUntil).toISOString() } : {}),
    ...(h.lastUsedAt ? { last_used_at: new Date(h.lastUsedAt).toISOString() } : {}),
  };
}

const groupOf = (k: CerebrasKey) => k.name ?? k.provider ?? "cerebras";
const distribute = (keys: CerebrasKey[], primaryGroup?: string) =>
  distributeCandidates(keys, {
    groupOf,
    tierOf: (k) => providerTier(groupOf(k)),
    healthOf: (k) => k,
    primaryGroup,
  });

/** Cooling candidates kept as a bounded last-resort tail. Diverse by
 *  provider first (one key per provider, soonest expiry first): the old
 *  flat 3 soonest could be three keys of one dead provider while a
 *  fourth provider that had already recovered was never probed. */
const COOLING_TAIL_MAX = 8;
function withCoolingTail(ordered: CerebrasKey[]): CerebrasKey[] {
  const now = Date.now();
  const ready = ordered.filter((k) => healthBucket(k, now) < 2);
  const cooling = ordered.filter((k) => healthBucket(k, now) === 2);
  const seenGroups = new Set<string>();
  const diverse: CerebrasKey[] = [];
  const rest: CerebrasKey[] = [];
  for (const k of cooling) {
    const g = groupOf(k);
    if (seenGroups.has(g)) rest.push(k);
    else { seenGroups.add(g); diverse.push(k); }
  }
  return [...ready, ...[...diverse, ...rest].slice(0, COOLING_TAIL_MAX)];
}

type PoolRow = Record<string, unknown>;
function rowKey(r: PoolRow, base: Partial<CerebrasKey>): CerebrasKey | null {
  const api_key = String(r.api_key ?? "").trim();
  if (!api_key) return null;
  return {
    id: String(r.id),
    table: "provider_api_keys",
    api_key,
    failure_count: Number(r.failure_count ?? 0),
    ...(r.last_used_at ? { last_used_at: String(r.last_used_at) } : {}),
    ...(r.cooldown_until ? { cooldown_until: String(r.cooldown_until) } : {}),
    ...base,
  } as CerebrasKey;
}

/**
 * Every compat-provider key (Meta + free + generic), health-ordered.
 * Cooling keys are excluded unless `includeCooling` — callers that only
 * want a ready key (e.g. Telegram's Gemini lookup) keep that contract,
 * while the main rotation appends a bounded cooling tail as last resort.
 */
/**
 * One pool query for every provider group. The rotation used to run
 * three parallel Supabase queries (coarena / compat / cerebras) before
 * every model step; a single round trip plus the short in-process cache
 * below keeps pool lookup off the reply's critical path.
 */
let poolUnreachableLogged = false;
async function fetchPoolRows(supabase: SupabaseClient | null): Promise<PoolRow[]> {
  if (!supabase) {
    // Live Dec 23: the deployment had no service-role env, the pool read
    // silently returned [] and every chat died as "all providers down".
    // Name the missing bootstrap once in logs (never a value).
    if (!poolUnreachableLogged) { poolUnreachableLogged = true; console.error("[keys] provider pool unreachable: SUPABASE_SERVICE_ROLE_KEY/CEYO_SERVICE_ROLE_KEY missing in server env"); }
    return [];
  }
  const names = [...new Set(["coarena", "cerebras", ...allCompatProviders().map((p) => p.name)])];
  const { data, error } = await supabase
    .from("provider_api_keys")
    .select("id,api_key,provider,cooldown_until,failure_count,last_used_at")
    .in("provider", names)
    .eq("status", "active")
    .order("last_used_at", { ascending: true, nullsFirst: true });
  if (error) console.error("[keys] provider pool query failed:", error.message);
  return (data ?? []) as PoolRow[];
}

export async function getFreeProviderKeys(
  supabase: SupabaseClient | null = adminClient(),
  includeCooling = false,
  prefetchedRows?: PoolRow[],
): Promise<CerebrasKey[]> {
  const providers = allCompatProviders();
  const out: CerebrasKey[] = [];
  const rows = prefetchedRows ?? (await fetchPoolRows(supabase).catch(() => [] as PoolRow[]));
  for (const p of providers) {
    const url = providerUrl(p);
    if (!url) continue; // e.g. Cloudflare without an account id: skip, never fatal
    const base = { provider: "compat" as const, url, models: providerModels(p), name: p.name };
    const seen = new Set<string>();
    const poolRows = rows.filter((row) => row.provider === p.name);
    for (const r of poolRows) {
      const key = rowKey(r, base);
      if (!key || seen.has(key.api_key)) continue;
      seen.add(key.api_key);
      out.push(key);
    }
    // Env keys are the last fallback for this provider: they are reached when
    // every pool key failed (or is cooling down), instead of never being
    // tried because a pool row exists.
    const configured = [...new Set([...envKeys(p.env), ...(EXTRA_TOKEN_ENVS[p.name] ?? []).flatMap((name) => envKeys(name))])];
    const keylessOptedIn = keylessEnabled(p.name);
    // Privacy gate: anonymous lanes are opt-in only, and a configured key
    // replaces (never supplements) the synthetic bearer.
    const effective = p.keyless && keylessOptedIn && configured.length === 0 ? ["unused"] : configured;
    effective.forEach((api_key, i) => {
      if (seen.has(api_key)) return;
      const id = api_key === "unused" ? `env-${p.name}-keyless` : i ? `env-${p.name}-${i + 1}` : `env-${p.name}`;
      out.push({ id, table: "env", api_key, failure_count: 0, ...base, ...envKeyHealth(id) });
    });
  }
  const ordered = distribute(out, PRIMARY_PROVIDER_NAME);
  return includeCooling ? ordered : ordered.filter((k) => healthBucket(k) < 2);
}

/** CoArena (OpenAI-compatible) serves the strongest model first; Cerebras keys follow as the automatic fallback. */
export const COARENA_URL = "https://coarena.ai/api/v1/chat/completions";
export const COARENA_MODEL = "gpt-6-luna";

export const CEREBRAS_BASE = "https://api.cerebras.ai/v1";

/** The only two models Cerebras serves on shared inference. */
export const CEREBRAS_MODELS = {
  /** Default for every text/agent turn (owner chose Qwen over gpt-oss for answer quality). */
  text: "qwen-3.8-27b",
  /** The only one that accepts images. */
  vision: "qwen-3.8-27b",
} as const;

/** Second shared-inference model: tried when the requested Cerebras model is
 *  rejected as unknown/unavailable, so one bad model id cannot kill a reply. */
export const CEREBRAS_FALLBACK_MODEL = "gpt-oss-120b";

function adminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.CEYO_SUPABASE_URL) || process.env.VITE_SUPABASE_URL || "https://kcrssdgsefhpzoidlhhm.supabase.co";
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.CEYO_SERVICE_ROLE_KEY);
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

/** Active CoArena keys, health-ordered (cooling only when asked). */
async function getCoarenaKeys(supabase: SupabaseClient | null, includeCooling = false, prefetchedRows?: PoolRow[]): Promise<CerebrasKey[]> {
  const out: CerebrasKey[] = [];
  const seen = new Set<string>();
  {
    const rows = (prefetchedRows ?? (await fetchPoolRows(supabase).catch(() => [] as PoolRow[])))
      .filter((r) => r.provider === "coarena");
    for (const r of rows) {
      const key = rowKey(r, { provider: "coarena" });
      if (!key || seen.has(key.api_key)) continue;
      seen.add(key.api_key);
      out.push(key);
    }
  }
  // Env keys last (see getFreeProviderKeys): reached after pool keys fail.
  envKeys("COARENA_API_KEY").forEach((api_key, i) => {
    if (seen.has(api_key)) return;
    const id = i ? `env-coarena-${i + 1}` : "env-coarena";
    out.push({ id, table: "env", api_key, failure_count: 0, provider: "coarena", ...envKeyHealth(id) });
  });
  const ordered = distribute(out);
  return includeCooling ? ordered : ordered.filter((k) => healthBucket(k) < 2);
}

/**
 * Every usable key across ALL configured providers, health-ordered with
 * smart distribution: healthy Meta first, then round-robin across
 * CoArena/Cerebras/free/generic groups (LRU inside a group), then
 * half-open probes, then a bounded cooling tail. A provider whose
 * breaker is open never blocks a healthy fallback, and when everything
 * is cooling the soonest-expiring keys are still probed instead of the
 * reply dying as "not configured".
 */
/**
 * Short in-process pool cache: an agent turn makes many model steps and
 * each one used to re-query the pool before its first token. 15s keeps
 * health/LRU fresh enough; any recorded failure invalidates at once so a
 * key that just died is never retried from cache on the next step.
 * CEYO_POOL_CACHE_MS=0 disables; tests always bypass (fixture rows change
 * between cases without env changes).
 */
const poolCache = new Map<string, { at: number; keys: CerebrasKey[] }>();
/** One in-flight load per kind: concurrent steps/turns on a cache miss
 *  share the pool query instead of stampeding Supabase in parallel. */
const poolInflight = new Map<string, Promise<CerebrasKey[]>>();
export function clearProviderPoolCache(): void {
  poolCache.clear();
}
function poolCacheTtlMs(): number {
  if (process.env.NODE_ENV === "test") return 0;
  const raw = Number(process.env.CEYO_POOL_CACHE_MS);
  return Number.isFinite(raw) && raw >= 0 ? raw : 15_000;
}
async function cachedPool(kind: string, load: () => Promise<CerebrasKey[]>): Promise<CerebrasKey[]> {
  const ttl = poolCacheTtlMs();
  if (ttl <= 0) return load();
  const hit = poolCache.get(kind);
  if (hit && Date.now() - hit.at < ttl) return hit.keys;
  const pending = poolInflight.get(kind);
  if (pending) return pending;
  const promise = load()
    .then((keys) => { poolCache.set(kind, { at: Date.now(), keys }); return keys; })
    .finally(() => { if (poolInflight.get(kind) === promise) poolInflight.delete(kind); });
  poolInflight.set(kind, promise);
  return promise;
}

export async function getCerebrasKeys(): Promise<CerebrasKey[]> {
  return cachedPool("all", async () => {
    const supabase = adminClient();
    // Config that used to be Lovable env now lives in the pool too
    // (provider megsy_api_base / cloudflare_account_id); env fallback.
    // The secret reads and the pool-row query are independent: together,
    // not serially, on the pre-first-token path (secrets must land before
    // providerUrl() runs inside the builders below).
    const [, rows] = await Promise.all([
      Promise.all([poolSecret("MEGSY_API_BASE"), poolSecret("CEYO_CLOUDFLARE_ACCOUNT_ID")]).catch(() => []),
      fetchPoolRows(supabase).catch(() => [] as PoolRow[]),
    ]);
    const [coarena, compat, cerebras] = await Promise.all([
      getCoarenaKeys(supabase, true, rows).catch(() => [] as CerebrasKey[]),
      getFreeProviderKeys(supabase, true, rows).catch(() => [] as CerebrasKey[]),
      getCerebrasOnlyKeys(supabase, true, rows).catch(() => [] as CerebrasKey[]),
    ]);
    return withCoolingTail(distribute([...compat, ...coarena, ...cerebras], PRIMARY_PROVIDER_NAME));
  });
}

/** Fallback keys (no Meta Model API, no CoArena): Cerebras and the free/generic providers, health-ordered — the independent backup used when the primary model returns nothing. */
export async function getCerebrasFallbackKeys(): Promise<CerebrasKey[]> {
  return cachedPool("fallback", async () => {
    const supabase = adminClient();
    const rows = await fetchPoolRows(supabase).catch(() => [] as PoolRow[]);
    const [compat, cerebras] = await Promise.all([
      getFreeProviderKeys(supabase, true, rows).catch(() => [] as CerebrasKey[]),
      getCerebrasOnlyKeys(supabase, true, rows).catch(() => [] as CerebrasKey[]),
    ]);
    const pool = [...cerebras, ...compat.filter((k) => k.name !== PRIMARY_PROVIDER_NAME && k.name !== "meta")];
    return withCoolingTail(distribute(pool));
  });
}

async function getCerebrasOnlyKeys(supabase: SupabaseClient | null, includeCooling = false, prefetchedRows?: PoolRow[]): Promise<CerebrasKey[]> {
  const rows: CerebrasKey[] = [];
  const seen = new Set<string>();
  {
    const poolRows = (prefetchedRows ?? (await fetchPoolRows(supabase).catch(() => [] as PoolRow[])))
      .filter((r) => r.provider === "cerebras");
    for (const r of poolRows) {
      const key = rowKey(r, {});
      if (!key || seen.has(key.api_key)) continue;
      seen.add(key.api_key);
      rows.push(key);
    }
  }
  // Env keys after ready pool keys (reached when every pool key fails),
  // before cooling keys: a ready env key beats waiting out a cooldown.
  envKeys("CEREBRAS_API_KEY").forEach((api_key, i) => {
    if (seen.has(api_key)) return;
    const id = i ? `env-${i + 1}` : "env";
    rows.push({ id, table: "env", api_key, failure_count: 0, ...envKeyHealth(id) });
  });
  const ordered = distribute(rows);
  if (includeCooling) return ordered;
  const ready = ordered.filter((k) => healthBucket(k) < 2);
  // Only rate-limited keys left: still use them (soonest first); the request waits out Retry-After instead of failing the reply.
  return ready.length ? ready : ordered;
}

export async function hasCerebrasKey(): Promise<boolean> {
  return (await getCerebrasKeys()).length > 0;
}

export async function markCerebrasUse(key: CerebrasKey): Promise<void> {
  // Keep the cached candidate objects truthful in-process.
  key.failure_count = 0;
  key.cooldown_until = null;
  key.last_used_at = new Date().toISOString();
  if (key.table === "env") {
    // Success closes the env breaker and stamps LRU for distribution.
    envHealth.set(key.id, { failures: 0, cooldownUntil: 0, lastUsedAt: Date.now() });
    return;
  }
  const supabase = adminClient();
  if (!supabase) return;
  try {
    await supabase
      .from("provider_api_keys")
      .update({ last_used_at: new Date().toISOString(), failure_count: 0, last_error: null, cooldown_until: null })
      .eq("id", key.id);
  } catch { /* bookkeeping must never break a reply */ }
}

/**
 * Key bookkeeping for a failed request. Only key/account-shaped failures
 * count against the key:
 * - 402 (out of credit) and 401/403 (revoked/forbidden) open the breaker
 *   long (30m doubling to 6h — billing/auth cannot heal by retrying);
 *   401/403 also disables the key after 3 strikes, so one transient
 *   WAF/geo 403 cannot permanently shrink the pool.
 * - 429 cools medium (5m doubling to 1h, Retry-After honoured).
 * - 5xx/network cools short (30s doubling to 10m).
 * - Request-shaped errors (400/404/409/413/422/…) say nothing about the key —
 *   a malformed request or unknown model must never disable or cool down a
 *   healthy key. (Callers that marked every non-OK response used to disable
 *   pool keys on a single 400.)
 * Env keys persist the same breaker in process memory. Fail-soft: a
 * bookkeeping error never breaks the reply that already failed over.
 */
export async function markCerebrasFailure(
  key: CerebrasKey,
  status: number,
  error: string,
  retryAfterSeconds?: number,
): Promise<void> {
  const auth = status === 401 || status === 403;
  const temporary = status === 402 || status === 429 || status >= 500 || status === 0 || status === 408;
  if (!auth && !temporary) return;
  const failures = key.failure_count + 1;
  const cooldownMs = cooldownMsForStatus(status, failures, retryAfterSeconds);
  // A just-failed key must not be retried from the pool cache next step.
  key.failure_count = failures;
  key.cooldown_until = new Date(Date.now() + cooldownMs).toISOString();
  clearProviderPoolCache();
  if (key.table === "env") {
    const prev = envHealth.get(key.id);
    envHealth.set(key.id, {
      failures,
      cooldownUntil: Date.now() + cooldownMs,
      lastUsedAt: prev?.lastUsedAt ?? 0,
    });
    return;
  }
  const supabase = adminClient();
  if (!supabase) return;
  const disabled = auth && failures >= 3;
  try {
    await supabase
      .from("provider_api_keys")
      .update({
        failure_count: failures,
        last_error: `upstream_${status}`,
        status: disabled ? "disabled" : "active",
        cooldown_until: disabled ? null : new Date(Date.now() + cooldownMs).toISOString(),
      })
      .eq("id", key.id);
  } catch { /* fail-soft */ }
}
