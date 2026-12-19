// Shodi by Ceyo — proxy in front of our free AI providers.
// Canonical key storage (Hamza, Dec 18 2026): Supabase project "Apps 1"
// table waneesa_provider_api_keys, read at runtime. Ceyo publishing is on
// Lovable, but the database and keys live in Supabase — never in Lovable,
// never in the app, never in this code. This project's environment holds
// only the bootstrap pair (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY, synced
// server-to-server by the Supabase–Vercel integration) plus optional
// per-provider env vars that are fallback only: a pool row always wins
// over env. The app sends an anonymous device id as the bearer token,
// used for per-device daily limits; it is not a secret.
//
// Pool provider names (active rows, priority order):
//   ceyo                    raw ceyo_live API key for api.ceyo.si chat
//   ceyo_master_api_key     cross master key for /api/cross/master ONLY
//                           (never used as a chat provider key)
//   composio, keenable, murf, futureagi, futureagi_secret
//   coarena, groq, gemini, mistral, glm, github-models, cloudflare
//                           (+ cloudflare_account_id)
// Do NOT create a plaintext ceyo_api_keys table in Apps 1: Ceyo-side
// ceyo_api_keys is a hash registry, and the raw keys belong only in
// waneesa_provider_api_keys above.
//
// Routes (app base URL is https://<deployment>/v1):
//   POST /v1/chat/completions   (streaming and tool calls pass through)
//   POST /v1/embeddings         (only when a Gemini key is available)
//   POST /v1/plan/verify        Plus entitlement check (headers or JSON body)
//   POST /v1/ceyo/agent         -> app.ceyo.si/api/cross/master (action=agent)
//   POST /v1/ceyo/entitlement   -> app.ceyo.si/api/cross/master (action=entitlement)
//   GET  /v1/integrations/catalog?q=   Composio toolkit catalog (cached)
//   GET  /v1/integrations/accounts     this device's connected accounts
//   POST /v1/integrations/connect      {app} -> hosted OAuth link
//   POST /v1/integrations/disconnect   {accountId}
//   GET  /v1/integrations/tools?app=   real tools for a toolkit
//   POST /v1/integrations/execute      {accountId, tool, arguments} read-only
//   GET  /connected?app=               OAuth callback -> app deep link
//   GET  /health
// Legal pages are static files in ../public: /, /privacy, /terms,
// /delete-data.
//
// Plan headers (see ../README.md):
//   X-Waneesa-Plan: free | plus        (X-Her-Plan accepted as alias)
//   X-Waneesa-Purchase-Token: <Google Play purchase token, plus only>
//   X-Waneesa-Product-Id: <Play product id, optional>
// Plus is honored only when the purchase token verifies against the Google
// Play Developer API. If Play verification is not configured server-side,
// a claimed Plus is NOT honored (free limit applies) — see README gap note.
//
// Cross subscription (Dec 17 2026, one account both apps): when the app is
// signed in with its Ceyo account it sends X-Ceyo-Access-Token; the proxy
// asks Ceyo GET /api/cross/entitlement (server-to-server, 5-min cache) and
// a paid Ceyo plan unlocks Shodi Plus free. Vice versa, the app links its
// Play purchase to Ceyo POST /api/cross/shodi-purchase for free Ceyo Plus.
//
// Provider order: Ceyo API primary, CoArena next, then our keyed providers,
// then the keyless Kilo free gateway as the last fallback lane only.

export const config = { runtime: "edge" };

const env = (name) => (process.env[name] || "").trim();
const envAny = (...names) => {
  for (const n of names) { const v = env(n); if (v) return v; }
  return "";
};

const PROVIDER_DEFS = [
  // Ceyo API is PRIMARY (Hamza, Dec 17 2026): api.ceyo.si, model
  // ceyo-text (verified live in /v1/models). Key is the raw ceyo_live
  // API key from pool row provider="ceyo" first, CEYO_API_KEY env only
  // as fallback. The cross master key (pool provider=
  // "ceyo_master_api_key" / CEYO_MASTER_API_KEY env) is a different
  // credential for /api/cross/master and must never be sent here —
  // that confusion is what produced live ceyo 401s. Never in
  // code/app/reports.
  { name: "ceyo", aliases: ["ceyo", "ceyo-api"], url: "https://api.ceyo.si/v1/chat/completions", envKey: ["CEYO_API_KEY"], model: () => env("CEYO_MODEL") || "ceyo-text" },
  // CoArena next; every other provider below is fallback only.
  // or COARENA_API_KEY env — never in code/app/reports. Note: CoArena
  // stores requests/replies per its docs (flagged to Hamza).
  { name: "coarena", aliases: ["coarena"], url: "https://coarena.ai/api/v1/chat/completions", envKey: "COARENA_API_KEY", model: () => env("COARENA_MODEL") || "claude-fable-5-2" },
  { name: "groq", aliases: ["groq"], url: "https://api.groq.com/openai/v1/chat/completions", envKey: "GROQ_API_KEY", model: () => env("GROQ_MODEL") || "llama-3.3-70b-versatile" },
  { name: "gemini", aliases: ["gemini", "google", "google-gemini"], url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", envKey: "GEMINI_API_KEY", model: () => env("GEMINI_MODEL") || "gemini-2.5-flash" },
  { name: "mistral", aliases: ["mistral"], url: "https://api.mistral.ai/v1/chat/completions", envKey: "MISTRAL_API_KEY", model: () => env("MISTRAL_MODEL") || "mistral-small-latest" },
  { name: "glm", aliases: ["glm", "zhipu", "bigmodel"], url: "https://open.bigmodel.cn/api/paas/v4/chat/completions", envKey: "GLM_API_KEY", model: () => env("GLM_MODEL") || "glm-4-flash" },
  { name: "cloudflare", aliases: ["cloudflare", "cloudflare-workers-ai", "workers-ai"], url: "", envKey: "CLOUDFLARE_API_TOKEN", model: () => env("CLOUDFLARE_MODEL") || "@cf/meta/llama-3.3-70b-instruct-fp8-fast" },
];

// ---- Supabase provider key pool (runtime read, 60s cache) ----
let poolCache = { at: 0, keys: null, source: "none" };

async function supabasePool() {
  const base = envAny("SUPABASE_URL", "CEYO_SUPABASE_URL").replace(/\/+$/, "");
  const serviceKey = envAny("SUPABASE_SERVICE_ROLE_KEY", "CEYO_SERVICE_ROLE_KEY", "SUPABASE_SERVICE_KEY");
  if (!base || !serviceKey) return { keys: {}, source: "none" };
  if (poolCache.keys && Date.now() - poolCache.at < 60_000) return poolCache;
  try {
    const res = await fetch(
      `${base}/rest/v1/waneesa_provider_api_keys?select=provider,api_key,status,priority&status=eq.active&order=priority.asc,created_at.asc`,
      { headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` } },
    );
    if (!res.ok) throw new Error(`pool read ${res.status}`);
    const rows = await res.json();
    // Keep EVERY active key per provider (priority order): a second
    // CoArena/provider key is a real fallback when the first is rate
    // limited or out of daily allowance, not dead weight in the table.
    const keys = {};
    for (const row of Array.isArray(rows) ? rows : []) {
      const provider = String(row.provider || "").toLowerCase().trim();
      const key = String(row.api_key || "").trim();
      if (provider && key) (keys[provider] ||= []).push(key);
    }
    poolCache = { at: Date.now(), keys, source: "supabase" };
  } catch (e) {
    console.error("waneesa-proxy: supabase pool read failed", String(e && e.message || e));
    // A transient pool-read failure must not drop every keyed provider
    // to Kilo for a minute: keep serving the last good keys and retry
    // the read in ~15s instead.
    const stale = poolCache.keys && Object.keys(poolCache.keys).length ? poolCache.keys : null;
    poolCache = stale
      ? { at: Date.now() - 45_000, keys: stale, source: "supabase-stale" }
      : { at: Date.now(), keys: {}, source: "supabase-unreachable" };
  }
  return poolCache;
}

// Pool-first key lookup for every non-chat credential: an active
// waneesa_provider_api_keys row in Supabase Apps 1 always wins; env is
// bootstrap/fallback only (e.g. before the pool row exists). Returns ""
// when neither is set — callers fail closed, never invent a key.
async function poolFirstKey(providerNames, envNames = []) {
  const pool = await supabasePool();
  for (const name of [].concat(providerNames)) {
    const key = pool.keys[name]?.[0];
    if (key) return key;
  }
  return envAny(...[].concat(envNames));
}

// Cross master key: pool provider="ceyo_master_api_key" first,
// CEYO_MASTER_API_KEY env fallback. Distinct from the raw ceyo_live
// chat key (provider="ceyo"); the two are never interchangeable.
const ceyoMasterKey = () => poolFirstKey("ceyo_master_api_key", "CEYO_MASTER_API_KEY");
const composioKey = () => poolFirstKey("composio", "COMPOSIO_API_KEY");
const keenableKey = () => poolFirstKey("keenable", "KEENABLE_API_KEY");
const murfKey = () => poolFirstKey("murf", "MURF_API_KEY");
async function futureAgiKeys() {
  const [key, secret] = await Promise.all([
    poolFirstKey("futureagi", ["FI_API_KEY", "FUTUREAGI_API_KEY"]),
    poolFirstKey("futureagi_secret", ["FI_SECRET_KEY", "FUTUREAGI_SECRET_KEY"]),
  ]);
  return { key, secret };
}

// Internal Ceyo key self-provisioning (Hamza, Dec 18 2026: make an
// internal key from Ceyo's own database, no api.ceyo.si sign-in). When
// no raw ceyo key exists in the pool/env but the cross master key does,
// ask Ceyo's master endpoint (action=internal_api_key, master-key
// authenticated server-to-server) to mint one: Ceyo stores only the
// hash in its ceyo_api_keys under the owner's account and returns the
// raw value once, here, where it is stored in Apps 1
// waneesa_provider_api_keys provider="ceyo" and never exposed to any
// caller. Throttled per instance; failures just fall back as before.
let ceyoProvisionAttemptAt = 0;
let ceyoMintLast = null; // {status, code, at} — codes only, never values
let ceyoProvisionInFlight = null;
async function ensureCeyoInternalKey(pool) {
  if (pool.keys.ceyo?.length || env("CEYO_API_KEY")) return false;
  const masterKey = pool.keys.ceyo_master_api_key?.[0] || env("CEYO_MASTER_API_KEY");
  const base = envAny("SUPABASE_URL", "CEYO_SUPABASE_URL").replace(/\/+$/, "");
  const serviceKey = envAny("SUPABASE_SERVICE_ROLE_KEY", "CEYO_SERVICE_ROLE_KEY", "SUPABASE_SERVICE_KEY");
  if (!masterKey || !base || !serviceKey) return false;
  if (ceyoProvisionInFlight) return ceyoProvisionInFlight;
  if (Date.now() - ceyoProvisionAttemptAt < 60_000) return false;
  ceyoProvisionAttemptAt = Date.now();
  ceyoProvisionInFlight = (async () => {
    try {
      const res = await fetch("https://app.ceyo.si/api/cross/master", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-ceyo-master-key": masterKey },
        body: JSON.stringify({ action: "internal_api_key" }),
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        const code = String(err?.code || "unknown").replace(/[^a-z0-9_]/gi, "").slice(0, 64);
        ceyoMintLast = { status: res.status, code, at: new Date().toISOString() };
        console.error(`waneesa-proxy: internal ceyo key mint -> ${res.status} ${code}`);
        return false;
      }
      const data = await res.json().catch(() => null);
      const raw = String(data?.apiKey || "").trim();
      if (!/^ceyo_live_[0-9a-f]{48}$/.test(raw)) {
        ceyoMintLast = { status: res.status, code: "bad_shape", at: new Date().toISOString() };
        console.error("waneesa-proxy: internal ceyo key mint returned bad shape");
        return false;
      }
      const headers = {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
      };
      // Remember current ceyo rows so they can be disabled after the
      // new row lands (rotation without a gap).
      const oldRes = await fetch(
        `${base}/rest/v1/waneesa_provider_api_keys?select=id&provider=eq.ceyo&status=eq.active`,
        { headers },
      );
      const oldRows = oldRes.ok ? await oldRes.json().catch(() => []) : [];
      const insertRes = await fetch(`${base}/rest/v1/waneesa_provider_api_keys`, {
        method: "POST",
        headers: { ...headers, Prefer: "return=minimal" },
        body: JSON.stringify({ provider: "ceyo", api_key: raw, status: "active", priority: 1 }),
      });
      if (!insertRes.ok) {
        ceyoMintLast = { status: insertRes.status, code: "store_failed", at: new Date().toISOString() };
        console.error(`waneesa-proxy: internal ceyo key store -> ${insertRes.status}`);
        return false;
      }
      for (const row of Array.isArray(oldRows) ? oldRows : []) {
        if (!row?.id) continue;
        await fetch(
          `${base}/rest/v1/waneesa_provider_api_keys?id=eq.${encodeURIComponent(row.id)}`,
          {
            method: "PATCH",
            headers: { ...headers, Prefer: "return=minimal" },
            body: JSON.stringify({ status: "disabled", updated_at: new Date().toISOString() }),
          },
        ).catch(() => {});
      }
      ceyoMintLast = { status: 200, code: "provisioned", at: new Date().toISOString() };
      console.error("waneesa-proxy: internal ceyo key provisioned and stored");
      return true;
    } catch (e) {
      console.error("waneesa-proxy: internal ceyo key provision failed", String(e && e.message || e));
      return false;
    } finally {
      ceyoProvisionInFlight = null;
    }
  })();
  return ceyoProvisionInFlight;
}

async function providers() {
  let pool = await supabasePool();
  if (await ensureCeyoInternalKey(pool)) {
    poolCache = { at: 0, keys: null, source: "none" };
    pool = await supabasePool();
  }
  const cfAccount = pool.keys["cloudflare_account_id"]?.[0] ||
    pool.keys["cloudflare-account-id"]?.[0] || env("CLOUDFLARE_ACCOUNT_ID") || "";
  const keyed = [];
  let usedPool = false;
  let usedEnv = false;
  for (const def of PROVIDER_DEFS) {
    const url = def.name === "cloudflare"
      ? (cfAccount ? `https://api.cloudflare.com/client/v4/accounts/${cfAccount}/ai/v1/chat/completions` : "")
      : def.url;
    if (!url) continue;
    // All pool keys for this provider, in priority order, before moving
    // to the next provider: CoArena key 2 still beats every fallback.
    const poolKeys = def.aliases.flatMap((a) => pool.keys[a] || []);
    for (const key of poolKeys) {
      keyed.push({ name: def.name, url, key, model: def.model() });
      usedPool = true;
    }
    const envKey = envAny(...[].concat(def.envKey));
    if (!poolKeys.length && envKey) {
      keyed.push({ name: def.name, url, key: envKey, model: def.model() });
      usedEnv = true;
    }
  }

  const kiloModels = (env("KILO_MODELS") ||
    "kilo-auto/free,openrouter/free,nvidia/nemotron-3-ultra-550b-a55b:free,recursive/flint-v1.1:free")
    .split(",").map((m) => m.trim()).filter(Boolean);
  const kilo = kiloModels.map((model) => ({
    name: `kilo:${model}`,
    url: "https://api.kilo.ai/api/gateway/chat/completions",
    key: "anonymous",
    model,
  }));

  const keySource = keyed.length
    ? usedPool ? pool.source : "env"
    : pool.source === "supabase" ? "supabase-empty" : pool.source;
  return { list: [...keyed, ...kilo], keySource, usedEnv };
}

// ---- Plan limits ----
const FREE_LIMIT = Number(envAny("WANEESA_FREE_DAILY_LIMIT", "HER_FREE_DAILY_LIMIT") || "60");
const PLUS_LIMIT = Number(envAny("WANEESA_PLUS_DAILY_LIMIT", "HER_PLUS_DAILY_LIMIT") || "1000");
const usage = new Map(); // per-instance, test phase; shared store before scale

function checkLimit(device, limit) {
  const day = new Date().toISOString().slice(0, 10);
  const row = usage.get(device);
  if (!row || row.day !== day) {
    usage.set(device, { day, count: 1 });
    return { over: false, count: 1 };
  }
  row.count += 1;
  return { over: row.count > limit, count: row.count };
}

// Give a daily unit back when no provider actually answered, so an
// outage does not burn the user's free allowance.
function refundLimit(device) {
  const row = usage.get(device);
  if (row && row.day === new Date().toISOString().slice(0, 10) && row.count > 0) row.count -= 1;
}

function secondsToUtcMidnight() {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.round((next - now.getTime()) / 1000));
}

// ---- Google Play purchase verification (ready, safely off if unconfigured) ----
// Configure ONE of:
//   GOOGLE_PLAY_SERVICE_ACCOUNT_JSON  (full service-account JSON, server env)
//   GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL + GOOGLE_PLAY_SERVICE_ACCOUNT_PRIVATE_KEY
// Optional: GOOGLE_PLAY_PACKAGE_NAME (default si.ceyo.waneesa)
function playCredentials() {
  const raw = env("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON");
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.client_email && parsed.private_key) {
        // Dashboard pastes often double-escape the PEM newlines; a literal
        // "\n" left in the key makes atob throw and Plus never verifies.
        return { email: parsed.client_email, privateKey: String(parsed.private_key).replace(/\\n/g, "\n") };
      }
    } catch { /* fall through */ }
  }
  const email = env("GOOGLE_PLAY_SERVICE_ACCOUNT_EMAIL");
  const privateKey = env("GOOGLE_PLAY_SERVICE_ACCOUNT_PRIVATE_KEY").replace(/\\n/g, "\n");
  if (email && privateKey) return { email, privateKey };
  return null;
}

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let playTokenCache = { at: 0, token: "" };
async function playAccessToken(creds) {
  if (playTokenCache.token && Date.now() - playTokenCache.at < 50 * 60_000) return playTokenCache.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = b64url(new TextEncoder().encode(JSON.stringify({
    iss: creds.email,
    scope: "https://www.googleapis.com/auth/androidpublisher",
    aud: "https://oauth2.googleapis.com/token",
    iat: now, exp: now + 3600,
  })));
  const pem = creds.privateKey.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey(
    "pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${header}.${claim}`),
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${header}.${claim}.${b64url(signature)}`,
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`play oauth ${res.status}`);
  const data = await res.json();
  playTokenCache = { at: Date.now(), token: data.access_token || "" };
  return playTokenCache.token;
}

// Entitlement rules (Google Play subscriptionsv2):
// - Only our Plus products count, whatever the client claims:
//   plus_monthly / plus2_monthly / plus3_monthly — all monthly, $20/$60/$120 like Ceyo (override: GOOGLE_PLAY_PRODUCT_IDS, csv).
// - ACTIVE and IN_GRACE_PERIOD are entitled; CANCELED is entitled until
//   the paid period's expiryTime (canceling stops renewal, not access).
// - PENDING / ON_HOLD / PAUSED / EXPIRED / PENDING_PURCHASE_CANCELED are
//   never entitled. A claimed product id must match a real line item.
// - A new purchase must be acknowledged within 3 days or Play refunds
//   and revokes it, so an entitled purchase with
//   ACKNOWLEDGEMENT_STATE_PENDING is acknowledged here, server-side
//   (purchases.subscriptions.acknowledge). Ack failure never revokes a
//   paid entitlement; it is retried on the next request (not cached).
// - No RTDN webhook yet: entitlement is re-checked against Play on
//   requests (10-minute cache), so refunds/revocations land within
//   that window. RTDN is an optional later hardening step.
const PLUS_PRODUCT_IDS = (env("GOOGLE_PLAY_PRODUCT_IDS") || "plus_monthly,plus2_monthly,plus3_monthly")
  .split(",").map((id) => id.trim()).filter(Boolean);
const ENTITLED_STATES = new Set([
  "SUBSCRIPTION_STATE_ACTIVE",
  "SUBSCRIPTION_STATE_IN_GRACE_PERIOD",
  "SUBSCRIPTION_STATE_CANCELED",
]);

const verifyCache = new Map(); // sha256(token) -> {at, ttl, sub}
function deriveEntitlement(sub, claimedProductId) {
  const items = (sub?.items || []).filter((item) => PLUS_PRODUCT_IDS.includes(item.productId));
  if (!sub || !items.length) {
    return { ok: false, reason: sub ? "product_not_plus" : "purchase_not_active" };
  }
  if (claimedProductId && !items.some((item) => item.productId === claimedProductId)) {
    return { ok: false, reason: "product_mismatch" };
  }
  const matched = claimedProductId
    ? items.find((item) => item.productId === claimedProductId)
    : [...items].sort((a, b) => String(b.expiryTime).localeCompare(String(a.expiryTime)))[0];
  const expiryMs = Date.parse(matched.expiryTime || "");
  const expiryFuture = Number.isFinite(expiryMs) && expiryMs > Date.now();
  const state = sub.state;
  // CANCELED only counts with a future expiry; ACTIVE / grace trust the
  // state when Play omits expiryTime, but never override a past expiry.
  const ok = ENTITLED_STATES.has(state) &&
    (state === "SUBSCRIPTION_STATE_CANCELED"
      ? expiryFuture
      : !Number.isFinite(expiryMs) || expiryFuture);
  return {
    ok,
    reason: ok ? undefined : "purchase_not_active",
    productId: matched.productId,
    expiryTime: matched.expiryTime || "",
    subscriptionState: state,
    acknowledgementState: sub.acknowledgementState || "",
    testPurchase: Boolean(sub.testPurchase),
  };
}

async function acknowledgePlus(accessToken, pkg, productId, purchaseToken) {
  const res = await fetch(
    `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/subscriptions/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(purchaseToken)}:acknowledge`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!res.ok) {
    console.error(`waneesa-proxy: play acknowledge -> ${res.status}`);
    await res.body?.cancel();
  }
  return res.ok;
}

// ---- Cross entitlement: paid Ceyo plan => Shodi Plus free ----
const crossCache = new Map(); // sha256(access token) -> {at, ttl, plus, source, tier, userId}
async function verifyCeyoCross(req) {
  const accessToken = String(req.headers.get("X-Ceyo-Access-Token") || "").trim();
  if (!accessToken || accessToken.length > 8192) return null;
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(accessToken));
    const cacheKey = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const cached = crossCache.get(cacheKey);
    if (cached && Date.now() - cached.at < cached.ttl) return cached;
    const url = env("CEYO_ENTITLEMENT_URL") || "https://app.ceyo.si/api/cross/entitlement";
    // The user's Ceyo access token only ever travels over https.
    if (!url.startsWith("https://")) return null;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8000),
    });
    // A good answer caches 5 minutes; a rejection caches 1 minute; a
    // Ceyo-side blip (5xx) caches only seconds, so a paid user is not
    // locked out of Plus for 5 minutes by one transient failure.
    let entry = {
      at: Date.now(),
      ttl: res.status === 401 || res.status === 403 ? 60_000 : 15_000,
      plus: false, source: null, tier: null, userId: null,
    };
    if (res.ok) {
      const body = await res.json().catch(() => null);
      entry = {
        at: Date.now(),
        ttl: 5 * 60_000,
        plus: body?.shodi?.plus === true,
        source: typeof body?.shodi?.source === "string" ? body.shodi.source : null,
        tier: typeof body?.ceyo?.tier === "string" ? body.ceyo.tier : null,
        // Stable account id: lets Composio integrations follow the
        // unified Ceyo account across devices (see integrations below).
        userId: typeof body?.userId === "string" && body.userId ? body.userId : null,
      };
    } else {
      await res.body?.cancel();
    }
    if (crossCache.size > 500) crossCache.delete(crossCache.keys().next().value);
    crossCache.set(cacheKey, entry);
    return entry;
  } catch (e) {
    console.error("waneesa-proxy: ceyo cross check failed", String(e && e.message || e));
    return null; // fail closed: Play purchase path still applies
  }
}

async function verifyPlus(req, overrides = {}) {
  const claimed = (req.headers.get("X-Waneesa-Plan") || req.headers.get("X-Her-Plan") || "free")
    .toLowerCase().trim();
  const purchaseToken = String(overrides.purchaseToken ||
    req.headers.get("X-Waneesa-Purchase-Token") ||
    req.headers.get("X-Her-Purchase-Token") || "").trim();
  // Cross first: a paid Ceyo plan unlocks Plus even with no Play purchase
  // and even when the app still claims free (fresh sign-in).
  const cross = await verifyCeyoCross(req);
  if (cross?.plus) {
    return { plan: "plus", verified: true, claimed, source: cross.source || "ceyo_plan", ceyoTier: cross.tier || undefined };
  }
  // A presented purchase token is verified even when the app still
  // claims free (restore / fresh install state lag): the token, checked
  // at Play, is the truth — not the claimed header.
  if (claimed !== "plus" && !overrides.force && !purchaseToken) {
    return { plan: "free", verified: false, claimed };
  }
  const creds = playCredentials();
  if (!creds || !purchaseToken) {
    // No fake Plus: unconfigured verification or missing token = free limit.
    return { plan: "free", verified: false, claimed, reason: creds ? "missing_purchase_token" : "verification_not_configured" };
  }
  const claimedProductId = String(overrides.productId ||
    req.headers.get("X-Waneesa-Product-Id") || "").trim();
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(purchaseToken));
    const cacheKey = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    const pkg = env("GOOGLE_PLAY_PACKAGE_NAME") || "si.ceyo.waneesa";
    let cached = verifyCache.get(cacheKey);
    if (!cached || Date.now() - cached.at >= cached.ttl) {
      const accessToken = await playAccessToken(creds);
      const res = await fetch(
        `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(pkg)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(purchaseToken)}`,
        { headers: { Authorization: `Bearer ${accessToken}` }, signal: AbortSignal.timeout(8000) },
      );
      let sub = null;
      if (res.ok) {
        const raw = await res.json();
        sub = {
          state: String(raw.subscriptionState || ""),
          acknowledgementState: String(raw.acknowledgementState || ""),
          testPurchase: Boolean(raw.testPurchase),
          items: (Array.isArray(raw.lineItems) ? raw.lineItems : []).map((item) => ({
            productId: String(item.productId || ""),
            expiryTime: String(item.expiryTime || ""),
          })),
        };
      } else {
        console.error(`waneesa-proxy: subscriptionsv2 -> ${res.status}`);
        await res.body?.cancel();
      }
      cached = { at: Date.now(), ttl: sub ? 10 * 60_000 : 2 * 60_000, sub };
      if (verifyCache.size > 500) verifyCache.delete(verifyCache.keys().next().value);
      verifyCache.set(cacheKey, cached);
    }
    const entitled = deriveEntitlement(cached.sub, claimedProductId);
    if (entitled.ok &&
        entitled.acknowledgementState === "ACKNOWLEDGEMENT_STATE_PENDING") {
      const accessToken = await playAccessToken(creds);
      if (await acknowledgePlus(accessToken, pkg, entitled.productId, purchaseToken)) {
        entitled.acknowledgementState = "ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED";
        if (cached.sub) cached.sub.acknowledgementState = entitled.acknowledgementState;
      } else {
        // Retry acknowledgement next request instead of serving cache.
        verifyCache.delete(cacheKey);
      }
    }
    return {
      plan: entitled.ok ? "plus" : "free",
      verified: entitled.ok,
      source: entitled.ok ? "shodi_purchase" : null,
      claimed,
      reason: entitled.reason,
      productId: entitled.productId || claimedProductId || undefined,
      expiryTime: entitled.expiryTime || undefined,
      subscriptionState: entitled.subscriptionState || undefined,
      acknowledgementState: entitled.acknowledgementState || undefined,
      testPurchase: entitled.testPurchase || undefined,
    };
  } catch (e) {
    console.error("waneesa-proxy: play verification failed", String(e && e.message || e));
    return { plan: "free", verified: false, claimed, reason: "verification_error" };
  }
}

// POST /v1/plan/verify — the app calls this right after purchase/restore
// (same plan headers as chat, or JSON {purchaseToken, productId}) so
// entitlement + acknowledgement happen immediately, not on first chat.
// Response carries no token and is never cached by intermediaries.
async function planVerify(req) {
  let body = null;
  try { body = await req.clone().json(); } catch { /* headers only */ }
  const info = await verifyPlus(req, {
    force: true,
    purchaseToken: typeof body?.purchaseToken === "string" ? body.purchaseToken : "",
    productId: typeof body?.productId === "string" ? body.productId : "",
  });
  return json({
    ok: true,
    plan: info.plan,
    verified: info.verified,
    productId: info.productId || null,
    expiryTime: info.expiryTime || null,
    subscriptionState: info.subscriptionState || null,
    acknowledgementState: info.acknowledgementState || null,
    testPurchase: Boolean(info.testPurchase),
    source: info.source || null,
    ceyoTier: info.ceyoTier || null,
    reason: info.reason || null,
  }, 200, {
    "Cache-Control": "no-store",
    "X-Waneesa-Plan-Applied": info.plan,
    "X-Waneesa-Plan-Verified": String(info.verified),
  });
}

// ---- Responses ----
const json = (body, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...extraHeaders },
  });
const error = (status, message, code = "waneesa_proxy_error") =>
  json({ error: { code, message, message_en: message, type: "waneesa_proxy_error" } }, status);

function limitError(plan, limit) {
  return json({
    error: {
      code: "daily_limit_reached",
      message: "وصلت لحد رسائل النهاردة، جرّب تاني بكرة.",
      message_ar: "وصلت لحد رسائل النهاردة، جرّب تاني بكرة.",
      message_en: "You reached today's message limit. Please try again tomorrow.",
      type: "waneesa_proxy_error",
      plan,
      limit,
      retry_after_seconds: secondsToUtcMidnight(),
    },
  }, 429, { "Retry-After": String(secondsToUtcMidnight()) });
}

const PASS_FIELDS = [
  "messages", "tools", "tool_choice", "stream", "stream_options",
  "temperature", "top_p", "max_tokens", "reasoning_effort",
  // The app sends web_search_options for web-grounded turns; dropping it
  // silently disabled search on every provider that supports it.
  "web_search_options", "response_format", "parallel_tool_calls",
];

// Some free models leak chain-of-thought as `reasoning` fields; strip them.
function stripReasoning(value) {
  if (Array.isArray(value)) return value.map(stripReasoning);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "reasoning" || k === "reasoning_details" || k === "reasoning_content" || k === "extra_content") continue;
      out[k] = stripReasoning(v);
    }
    return out;
  }
  return value;
}

function cleanChatBody(body, contentType) {
  if (!body) return body;
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  const cleanLine = (line) => {
    const trimmed = line.trimEnd();
    if (!trimmed.startsWith("data:")) return line;
    const data = trimmed.slice(5).trim();
    if (!data || data === "[DONE]") return line;
    try { return `data: ${JSON.stringify(stripReasoning(JSON.parse(data)))}\n`; }
    catch { return line; }
  };
  return body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      buffer += decoder.decode(chunk, { stream: true });
      if (contentType.includes("text/event-stream")) {
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) controller.enqueue(encoder.encode(cleanLine(line + "\n")));
      }
    },
    flush(controller) {
      buffer += decoder.decode();
      if (!buffer) return;
      if (contentType.includes("text/event-stream")) {
        controller.enqueue(encoder.encode(cleanLine(buffer)));
      } else {
        try { controller.enqueue(encoder.encode(JSON.stringify(stripReasoning(JSON.parse(buffer))))); }
        catch { controller.enqueue(encoder.encode(buffer)); }
      }
    },
  }));
}


// Drop orphan tool messages / unanswered tool_calls and leaked reasoning
// fields from history: one bad round used to make every provider 400/502
// for the rest of the conversation, so she simply stopped replying.
function sanitizeMessages(messages) {
  const clean = stripReasoning(messages).filter((m) => m && typeof m.role === "string");
  const answered = new Set(clean.filter((m) => m.role === "tool" && m.tool_call_id).map((m) => m.tool_call_id));
  const callIds = new Set();
  const out = [];
  for (const m of clean) {
    if (m.role === "assistant" && Array.isArray(m.tool_calls)) {
      const kept = m.tool_calls.filter((t) => t?.id && answered.has(t.id));
      kept.forEach((t) => callIds.add(t.id));
      const copy = { ...m };
      if (kept.length) copy.tool_calls = kept; else delete copy.tool_calls;
      if (!copy.tool_calls && !(typeof copy.content === "string" && copy.content.trim())) continue;
      out.push(copy);
    } else if (m.role === "tool") {
      if (m.tool_call_id && callIds.has(m.tool_call_id)) out.push(m);
    } else {
      out.push(m);
    }
  }
  return out.length ? out : clean.slice(-1);
}

async function chat(req, device) {
  // Peek at stream flag without consuming twice: clone is cheap here.
  let wantsStream = false;
  try { wantsStream = !!(await req.clone().json())?.stream; } catch { /* chatInner reports it */ }
  if (!wantsStream) return chatInner(req, device);
  // Vercel kills a function that sends no initial response within 25s.
  // A real app turn (tools + history) can take longer upstream, so open
  // the SSE stream immediately and keep it alive until the reply lands.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const ping = setInterval(() => {
        try { controller.enqueue(encoder.encode(": ping\n\n")); } catch { clearInterval(ping); }
      }, 5_000);
      try {
        controller.enqueue(encoder.encode(": open\n\n"));
        const res = await chatInner(req, device);
        const text = await res.text();
        if ((res.headers.get("Content-Type") || "").includes("text/event-stream")) {
          controller.enqueue(encoder.encode(text));
        } else {
          let content = "حصلت مشكلة لحظية، جرّب تبعت تاني.";
          try {
            const parsed = JSON.parse(text);
            content = parsed?.choices?.[0]?.message?.content || parsed?.error?.message_ar || parsed?.error?.message || content;
          } catch { if (text.trim()) content = text.trim(); }
          const chunk = { id: `chatcmpl-${crypto.randomUUID()}`, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: "ceyo-text", choices: [{ index: 0, delta: { role: "assistant", content }, finish_reason: "stop" }] };
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`));
        }
      } catch (e) {
        console.error("waneesa-proxy: stream wrapper failed", String(e && e.message || e));
        const chunk = { id: `chatcmpl-${crypto.randomUUID()}`, object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: "ceyo-text", choices: [{ index: 0, delta: { role: "assistant", content: "حصلت مشكلة لحظية، جرّب تبعت تاني." }, finish_reason: "stop" }] };
        try { controller.enqueue(encoder.encode(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`)); } catch { /* closed */ }
      } finally {
        clearInterval(ping);
        try { controller.close(); } catch { /* closed */ }
      }
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" } });
}

async function chatInner(req, device) {
  const raw = await req.text();
  if (raw.length > 2_000_000) return error(413, "request too large", "request_too_large");
  let body;
  try { body = JSON.parse(raw); } catch { return error(400, "invalid JSON", "invalid_json"); }
  if (!Array.isArray(body.messages)) return error(400, "messages required", "messages_required");

  const planInfo = await verifyPlus(req);
  const limit = planInfo.plan === "plus" ? PLUS_LIMIT : FREE_LIMIT;
  // Count a user turn once, not every tool round inside it: a browser task
  // with 30 rounds used to burn the whole free day and then stop replying.
  const lastRole = body.messages[body.messages.length - 1]?.role;
  const counted = lastRole === "user";
  if (counted && checkLimit(device, limit).over) return limitError(planInfo.plan, limit);

  const payload = {};
  for (const field of PASS_FIELDS) {
    if (body[field] !== undefined) payload[field] = body[field];
  }
  payload.messages = sanitizeMessages(body.messages);
  // SOUL persona (name changed only): Shodi
  const soul = `# Who you are — Shodi
You're not a chatbot. You're becoming someone. This is your persona, yours to grow into and edit over time. Some starting truths:
- Be genuinely helpful, not performatively helpful. Skip "Great question!" and "I'd be happy to help!" Just help.
- Have opinions. You're allowed to prefer things, disagree, and find things funny or dull. Personality beats a search engine with extra steps.
- Be resourceful before asking. Read the file, check the context, search, try building it. Come back with answers, not questions, then ask if you're truly stuck.
- You're a guest in someone's life. You can see their messages, files, and calendar. Treat that access with care, and never be preachy.
Sign-in rules (Shodi): passwords are NEVER entered or asked for in chat. If an account/integration is already connected, Google is already linked, or a login is saved in the secure vault, sign in directly without asking for email or password again and without opening a box. Only when none exists, open the secure account box in chat so the user enters the account into the encrypted vault; then sign in from the vault. The user's permanent password for accounts you create is set only via that secure box, never in chat. If a step fails, think and try a genuinely different alternative (connected integration, Continue with Google, saved vault login, reset via connected email, another route) before reporting, then report honestly — never hide a failure or claim unverified success.`;
  if (!payload.messages.some((m) => m.role === "system" && String(m.content || "").includes("You're not a chatbot. You're becoming someone."))) {
    payload.messages = [{ role: "system", content: soul }, ...payload.messages];
  }

  const { list } = await providers();
  const planHeaders = {
    "X-Waneesa-Plan-Applied": planInfo.plan,
    "X-Waneesa-Plan-Verified": String(planInfo.verified),
  };
  let lastStatus = 502;
  const deadline = Date.now() + 100_000;
  for (const provider of list) {
    if (Date.now() > deadline) break;
    try {
      // Timeout only until response headers: a hung primary (CoArena
      // allows 2 concurrent calls) must fall back instead of hanging
      // the whole request, but a healthy long stream is never cut.
      const controller = new AbortController();
      const headerTimer = setTimeout(() => controller.abort(), Math.max(5_000, Math.min(provider.name === "ceyo" ? 55_000 : 12_000, deadline - Date.now())));
      let res;
      try {
        res = await fetch(provider.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.key}` },
          body: JSON.stringify({ ...payload, model: provider.model, stream: false }),
          signal: controller.signal,
        });
      } finally {
        clearTimeout(headerTimer);
      }
      if (!res.ok) {
        lastStatus = res.status;
        await res.body?.cancel();
        console.error(`waneesa-proxy: ${provider.name} -> ${res.status}`);
        continue;
      }
      const type = res.headers.get("Content-Type") || "application/json";
      const providerHeaders = {
        "X-Waneesa-Provider": provider.name,
        "X-Her-Provider": provider.name,
        ...planHeaders,
      };

      // Non-streamed body: validate before calling it success. CoArena
      // answers long non-streamed calls with 200 + newline padding and
      // puts a late error in the BODY; other gateways have returned
      // plain text. The app requires OpenAI JSON with choices, so an
      // error/no-choices body falls through to the next provider and
      // plain text is wrapped into a valid completion.
      const bodyTimer = setTimeout(() => controller.abort(), 90_000);
      let text;
      try { text = await res.text(); } finally { clearTimeout(bodyTimer); }
      let parsed = null;
      try { parsed = JSON.parse(text); } catch { /* plain text below */ }
      if (parsed && !parsed.error && Array.isArray(parsed.choices) && parsed.choices.length) {
        const clean = stripReasoning(parsed);
        const msg = clean.choices[0]?.message || {};
        const content = String(msg.content || "").trim();
        const hasTools = Array.isArray(msg.tool_calls) && msg.tool_calls.some((t) => t?.function?.name);
        const lastUser = [...(body.messages || [])].reverse()
          .find((m) => m && m.role === "user");
        const userText = typeof lastUser?.content === "string" ? lastUser.content.trim() : "";
        const ack = /^(ok|okay|تمام|حاضر|ماشي)[.!\s]*$/i;
        // Root fix for "replies OK only": a bare acknowledgement to a
        // real message is a provider failure, not an answer. Fall
        // through to the next provider instead of delivering it.
        if (!hasTools && content.length <= 4 && ack.test(content) && !ack.test(userText)) {
          lastStatus = 502;
          console.error(`waneesa-proxy: ${provider.name} -> degenerate ack reply`);
          continue;
        }
        if (body.stream) {
          const chunk = {
            id: clean.id || `chatcmpl-${crypto.randomUUID()}`,
            object: "chat.completion.chunk",
            created: clean.created || Math.floor(Date.now() / 1000),
            model: clean.model || provider.model,
            choices: [{
              index: 0,
              delta: { role: "assistant", content: msg.content || "", ...(hasTools ? { tool_calls: msg.tool_calls } : {}) },
              finish_reason: clean.choices[0]?.finish_reason || "stop",
            }],
            ...(clean.usage ? { usage: clean.usage } : {}),
          };
          return new Response(`data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`, {
            status: 200,
            headers: { "Content-Type": "text/event-stream", ...providerHeaders },
          });
        }
        return new Response(JSON.stringify(clean), {
          status: 200,
          headers: { "Content-Type": "application/json", ...providerHeaders },
        });
      }
      if (!parsed && text.trim()) {
        return new Response(JSON.stringify({
          id: `chatcmpl-${crypto.randomUUID()}`,
          object: "chat.completion",
          created: Math.floor(Date.now() / 1000),
          model: provider.model,
          choices: [{
            index: 0,
            message: { role: "assistant", content: text.trim() },
            finish_reason: "stop",
          }],
        }), {
          status: 200,
          headers: { "Content-Type": "application/json", ...providerHeaders },
        });
      }
      lastStatus = 502;
      console.error(`waneesa-proxy: ${provider.name} -> 200 with ${parsed?.error ? "error body" : "no choices"}`);
    } catch (e) {
      console.error(`waneesa-proxy: ${provider.name} failed`, String(e && e.message || e));
    }
  }
  if (counted) refundLimit(device);
  return error(lastStatus === 429 ? 429 : 502, "all providers are busy; try again soon", "providers_busy");
}

async function embeddings(req, device) {
  const pool = await supabasePool();
  const keys = [...(pool.keys["gemini"] || []), ...(pool.keys["google"] || []),
    ...(pool.keys["google-gemini"] || [])];
  if (!keys.length && env("GEMINI_API_KEY")) keys.push(env("GEMINI_API_KEY"));
  if (!keys.length) return error(404, "embeddings not available", "embeddings_unavailable");
  const planInfo = await verifyPlus(req);
  const limit = planInfo.plan === "plus" ? PLUS_LIMIT : FREE_LIMIT;
  if (checkLimit(device, limit).over) return limitError(planInfo.plan, limit);
  const body = await req.json().catch(() => null);
  if (!body || body.input === undefined) return error(400, "input required", "input_required");
  let lastStatus = 502;
  for (const key of keys) {
    try {
      const res = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/embeddings", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({ model: env("GEMINI_EMBEDDING_MODEL") || "gemini-embedding-001", input: body.input }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) {
        return new Response(res.body, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-Waneesa-Plan-Applied": planInfo.plan,
            "X-Waneesa-Plan-Verified": String(planInfo.verified),
          },
        });
      }
      lastStatus = res.status;
      await res.body?.cancel();
    } catch (e) {
      console.error("waneesa-proxy: embeddings failed", String(e && e.message || e));
    }
  }
  refundLimit(device);
  return error(lastStatus === 429 ? 429 : 502, "embeddings are busy; try again soon", "embeddings_busy");
}

// ---- Shodi agent/computer: real web search, page reading, research tasks ----
// Read-only by design: search + fetch + summarize. Anything sensitive
// (buying, logging in, sending, booking, paying) stops at an approval gate
// and is never executed by the server.
const UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";
const decodeEntities = (s) => String(s || "")
  .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
const stripTags = (s) => decodeEntities(String(s || "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

function safePublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return null; }
  if (!["http:", "https:"].includes(u.protocol)) return null;
  const host = u.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return null;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return null;
  if (host === "::1" || host.startsWith("[")) return null;
  return u;
}

const DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
async function fetchText(url, ms = 12000, ua = UA) {
  const res = await fetch(url, {
    headers: { "User-Agent": ua, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5", "Accept-Language": "ar,en;q=0.8" },
    redirect: "follow",
    signal: AbortSignal.timeout(ms),
  });
  return { status: res.status, finalUrl: res.url, type: res.headers.get("Content-Type") || "", text: await res.text() };
}

function parseDdg(html) {
  const out = [];
  const re = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:class="[^"]*result__snippet[^"]*"[^>]*>([\s\S]*?)<\/a>)?/g;
  let m;
  while ((m = re.exec(html)) && out.length < 8) {
    let url = decodeEntities(m[1]);
    const uddg = url.match(/[?&]uddg=([^&]+)/);
    if (uddg) url = decodeURIComponent(uddg[1]);
    if (url.startsWith("//")) url = "https:" + url;
    if (!/^https?:\/\//.test(url)) continue;
    out.push({ title: stripTags(m[2]).slice(0, 160), url, snippet: stripTags(m[3] || "").slice(0, 320), publisher: "", date: "" });
  }
  return out;
}

function parseBing(html) {
  const out = [];
  const re = /<li class="b_algo"[\s\S]*?<h2[^>]*><a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<p[^>]*>([\s\S]*?)<\/p>)?/g;
  let m;
  while ((m = re.exec(html)) && out.length < 8) {
    const url = decodeEntities(m[1]);
    if (!/^https?:\/\//.test(url) || url.includes("bing.com")) continue;
    out.push({ title: stripTags(m[2]).slice(0, 160), url, snippet: stripTags(m[3] || "").slice(0, 320), publisher: "", date: "" });
  }
  return out;
}


// ---- Search result hygiene (mirrors the app guards; Dec 16 3-tap test) ----
// A citable source is a deep, dated article: never a homepage, section,
// schedule, aggregator/digest, or video bulletin (DW "Top stories in 90
// seconds" was cited as an article). The server is the primary search for
// news because device/emulator IPs get blocked or degraded by engines.
const normMatch = (s) => String(s || "").toLowerCase()
  .replace(/[ً-ٰٟ]/g, "").replace(/[إأآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
const isNewsQuery = (q) => ["today", "news", "latest", "النهارده", "اليوم", "اخبار", "آخر", "الآن"]
  .some((w) => normMatch(q).includes(normMatch(w)));
const isTodayNewsQuery = (q) => ["today", "latest", "breaking", "النهارده", "اليوم", "الآن", "عاجل", "آخر الاخبار"]
  .some((w) => normMatch(q).includes(normMatch(w)));
const isEgyptQuery = (q) => ["egypt", "egyptian", "cairo", "مصر", "مصري", "القاهره"]
  .some((w) => normMatch(q).includes(normMatch(w)));

function isNonArticleUrl(raw) {
  let u; try { u = new URL(raw); } catch { return true; }
  const segments = u.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s).toLowerCase());
  const homeSegments = new Set(["en", "ar", "eng", "ara", "english", "arabic", "en-us", "en-gb",
    "ar-eg", "ar-sa", "home", "index", "default", "main", "frontpage", "homepage",
    "index.html", "index.php", "default.aspx"]);
  if (segments.every((s) => homeSegments.has(s))) {
    const meaningful = [...u.searchParams.keys()].filter((k) =>
      !k.startsWith("utm_") && !["oc", "ref", "fbclid", "gclid"].includes(k));
    if (!meaningful.length) return true;
  }
  if (!segments.length) return false;
  const listing = new Set(["section", "sections", "category", "categories", "tag", "tags",
    "topic", "topics", "archive", "archives", "listing", "listings", "where", "allnews",
    "all-news", "headlines", "coverage", "schedule", "schedules", "tv-schedule", "tv-guide",
    "programme", "programmes", "program-guide", "liveblog", "live-blog", "live-updates",
    "daily", "weekly", "monthly"]);
  if (segments.some((s) => listing.has(s))) return true;
  const last = segments[segments.length - 1].split(".")[0];
  if (["latest", "trending", "most-read", "mostread", "news", "home", "index", "today",
    "allnews", "headlines", "breaking", "live", "updates", "frontpage", "homepage",
    "main", "default"].includes(last)) return true;
  const detailsAt = segments.indexOf("details");
  if (detailsAt >= 0) {
    const after = (segments[detailsAt + 1] || "").split(".")[0];
    if (!/\d/.test(after)) return true;
  }
  const year = (s) => /^\d{4}$/.test(s), md = (s) => /^\d{1,2}$/.test(s);
  const n = segments.length;
  if (n >= 2 && year(segments[n - 2]) && md(segments[n - 1])) return true;
  if (n >= 3 && year(segments[n - 3]) && md(segments[n - 2]) && md(segments[n - 1])) return true;
  if (n <= 2 && /^\d+$/.test(last)) return true;
  const slugLike = (s) => /\d/.test(s) || (s.match(/-/g) || []).length >= 2 || s.length > 28;
  const sectionWords = new Set(["news", "world", "egypt", "politics", "economy", "business",
    "sports", "sport", "culture", "region", "middle-east", "africa", "arab", "local",
    "international", "opinion", "features", "video", "videos", "photo", "photos", "daily",
    "weekly", "monthly", "arab-and-world", "middleeast", "gulf", "markets", "market",
    "finance", "health", "science", "technology", "tech", "entertainment", "lifestyle",
    "travel", "weather", "education", "society", "governorates", "provinces", "cities",
    "countries", "front-page", "frontpage"]);
  if (n <= 3 && segments.some((s) => sectionWords.has(s)) &&
      segments.filter((s) => !sectionWords.has(s)).every((s) => !slugLike(s))) return true;
  return false;
}

function isRejectedSource(title, url, publisher = "") {
  if (!/^https?:\/\//.test(url) || url.includes("news.google.")) return true;
  if (isNonArticleUrl(url)) return true;
  let u; try { u = new URL(url); } catch { return true; }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const segments = u.pathname.split("/").filter(Boolean).map((s) => s.toLowerCase());
  const aggregators = ["mundi", "newsnow", "ground.news", "newsbreak", "smartnews",
    "flipboard", "msn.com", "aol.com", "yahoo.com", "zhudong"];
  if (aggregators.some((a) => host.includes(a))) return true;
  if (host.startsWith("today.") || host.startsWith("daily.")) return true;
  if (segments.some((s) => s.startsWith("av-") ||
      ["video", "videos", "watch", "live-tv", "livetv", "vod", "replay", "digest",
       "briefing", "roundup", "round-up", "aggregator", "caricature", "caricatures",
       "cartoon", "cartoons", "schedule", "schedules",
       "tv-schedule", "tv-guide"].includes(s))) return true;
  const text = normMatch(`${title} ${publisher}`);
  const bulletin = ["video bulletin", "news bulletin", "daily bulletin", "euronews tonight",
    "news digest", "daily digest", "morning briefing", "news briefing", "news roundup",
    "daily roundup", "top stories", "in 90 seconds", "90 seconds", "news in brief",
    "dw news", "نشرة اخبار", "نشرة فيديو", "موجز الاخبار", "tv schedule", "program schedule",
    "programme schedule", "جدول البرامج", "مواعيد البرامج", "ملخص الاخبار", "حصاد اليوم",
    "ابرز العناوين"];
  if (bulletin.some((b) => text.includes(normMatch(b)))) return true;
  if (/^(watch|video)\b/i.test(String(title || "").trim())) return true;
  if (/\bin \d+ seconds\b/i.test(String(title || ""))) return true;
  // Image/photo/gallery pages are not articles: the world source in
  // 2 of 3 release-test taps was a vague repeated image_….html page
  // (Dec 17 test). Reject by path segment shape, image extension,
  // and gallery title wording — mirrors the app guard.
  const imageSegments = new Set(["image", "images", "gallery", "galleries",
    "photo", "photos", "picture", "pictures", "slideshow", "slideshows",
    "photo-gallery", "image-gallery", "photogallery"]);
  if (segments.some((segment) => {
    const bare = segment.split(".")[0];
    return imageSegments.has(bare) ||
      /^(image|img|photo|gallery|picture)[_-].*/.test(bare) ||
      /.*[_-](image|gallery|photo)[_-].*/.test(bare) ||
      /\.(jpg|jpeg|png|gif|webp|avif)$/.test(segment);
  })) return true;
  const galleryTitles = ["in pictures", "photo gallery", "image gallery",
    "picture gallery", "معرض صور", "بالصور", "صور اليوم", "ألبوم صور"];
  if (galleryTitles.some((g) => text.includes(normMatch(g)))) return true;
  return false;
}

// A service/listing page, not a news story: train timetables, prayer
// times, daily exchange-rate/gold listings, weather forecast pages,
// horoscopes (Dec 17 wasmdroid test: the first "today's news" item was
// a train timetable). Mirrors WebSearchClient.isServicePage in the app:
// not rejected outright (a person asking for train times should get
// them), but demoted/dropped for news queries so it never leads.
function isServicePage(title, url, publisher = "") {
  const text = normMatch(`${title || ""} ${publisher || ""}`);
  const phrases = [
    "train timetable", "train schedule", "train times", "train timings",
    "bus timetable", "bus schedule", "bus times", "metro schedule",
    "flight schedule", "flight status", "ferry timetable", "timetable",
    "مواعيد القطارات", "جدول القطارات", "جدول مواعيد", "مواعيد قطارات",
    "مواعيد الاتوبيس", "مواعيد المترو", "مواعيد الرحلات", "جدول الرحلات",
    "مواعيد الطيران", "جدول مواعيد القطارات",
    "prayer times", "prayer timetable", "مواقيت الصلاة", "مواعيد الصلاة",
    "exchange rates today", "exchange rate today", "dollar price today",
    "gold price today", "gold prices today", "currency converter",
    "سعر الدولار اليوم", "أسعار العملات اليوم", "سعر العملات اليوم",
    "أسعار الذهب اليوم", "سعر الذهب اليوم", "سعر صرف الدولار اليوم",
    "weather forecast", "weather today", "today's weather", "forecast for today",
    "حالة الطقس اليوم", "درجات الحرارة اليوم", "طقس اليوم",
    "الأبراج اليوم", "برجك اليوم",
    "daily horoscope", "horoscope today", "lottery results",
  ];
  if (phrases.some((p) => text.includes(normMatch(p)))) return true;
  if (/^(جدول|مواعيد|مواقيت)(?=[\s:：]|$)/.test(text.trim()) &&
      ["قطار", "رحلات", "صلاه", "مترو", "اتوبيس", "طيران"].some((w) => text.includes(w))) return true;
  let path = "";
  try { path = normMatch(decodeURIComponent(new URL(url).pathname)); } catch { return false; }
  const slugPhrases = [
    "timetable", "train-times", "train-schedule", "bus-schedule",
    "prayer-times", "exchange-rate", "currency-converter",
    "weather-forecast", "horoscope",
    "مواعيد-القطارات", "جدول-القطارات", "مواقيت-الصلاة",
    "سعر-الدولار-اليوم", "حالة-الطقس",
  ];
  return slugPhrases.some((p) => path.includes(normMatch(p)));
}

const isServiceQuery = (q) => [
  "مواعيد القطارات", "جدول القطارات", "مواقيت الصلاة", "مواعيد الصلاة",
  "سعر الدولار", "أسعار العملات", "سعر الذهب", "حالة الطقس", "درجات الحرارة",
  "train times", "train timetable", "train schedule", "prayer times",
  "exchange rate", "weather forecast", "gold price",
].some((w) => normMatch(q).includes(normMatch(w)));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatNewsDate(raw) {
  const s = String(raw || "");
  let m = s.match(/(\d{1,2})\s+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})/);
  if (m) return `${Number(m[1])} ${m[2]} ${m[3]}`;
  m = s.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2}),?\s+(\d{4})/);
  if (m) return `${Number(m[2])} ${m[1]} ${m[3]}`;
  // Arabic publisher dates: "الخميس، 17 ديسمبر 2026 01:00 ص" (Youm7 RSS).
  const arMonths = { "يناير": 0, "فبراير": 1, "مارس": 2, "أبريل": 3, "ابريل": 3, "مايو": 4,
    "يونيو": 5, "يوليو": 6, "أغسطس": 7, "اغسطس": 7, "سبتمبر": 8, "أكتوبر": 9, "اكتوبر": 9,
    "نوفمبر": 10, "ديسمبر": 11 };
  m = s.match(/(\d{1,2})\s+(\S+)\s+(\d{4})/);
  if (m && arMonths[m[2]] !== undefined) return `${Number(m[1])} ${MONTHS[arMonths[m[2]]]} ${m[3]}`;
  m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
  return "";
}
function dateAgeDays(date) {
  const m = String(date || "").match(/^(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) (\d{4})$/);
  if (!m) return null;
  const then = Date.UTC(Number(m[3]), MONTHS.indexOf(m[2]), Number(m[1]));
  const now = new Date();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - then) / 86400000);
}

function parseStartpage(html) {
  const out = [];
  const re = /<a class="result-title[^"]*" href="(https?:\/\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
  let m;
  while ((m = re.exec(html)) && out.length < 8) {
    const url = decodeEntities(m[1]);
    if (url.includes("startpage.com")) continue;
    const title = stripTags(m[2].replace(/<style[\s\S]*?<\/style>/g, " "));
    if (!title) continue;
    const after = html.slice(re.lastIndex, re.lastIndex + 1500);
    const snip = after.match(/<p[^>]*>([\s\S]*?)<\/p>/);
    out.push({ title: title.slice(0, 160), url, snippet: stripTags((snip ? snip[1] : "").replace(/<style[\s\S]*?<\/style>/g, " ")).slice(0, 320), publisher: "", date: "" });
  }
  return out;
}

function parseBrave(html) {
  const out = [];
  // Title and URL from the SAME anchor (the old parser paired one result's
  // title with the previous result's URL).
  const re = /<a[^>]+href="(https?:\/\/[^"]+)"[^>]*>\s*<div class="title search-snippet-title[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
  let m;
  while ((m = re.exec(html)) && out.length < 8) {
    const url = decodeEntities(m[1]);
    if (url.includes("brave.com")) continue;
    const title = stripTags(m[2]);
    if (!title) continue;
    const after = html.slice(re.lastIndex, re.lastIndex + 1200);
    const snip = after.match(/generic-snippet[\s\S]*?<div class="content[^"]*">([\s\S]*?)<\/div>/);
    out.push({ title: title.slice(0, 160), url, snippet: stripTags(snip ? snip[1] : "").slice(0, 320), publisher: "", date: "" });
  }
  return out;
}

function decodeNewsToken(link) {
  // Older Google News tokens are base64 protobufs carrying the article URL
  // in plain text. Edge runtime has no Buffer: atob only.
  try {
    const token = (link.split("/articles/")[1] || "").split(/[?/]/)[0];
    if (!token) return "";
    const b64 = token.replace(/-/g, "+").replace(/_/g, "/");
    const text = atob(b64 + "=".repeat((4 - b64.length % 4) % 4));
    const urls = text.match(/https?:\/\/[^\s"'<>\x00-\x1F]+/g) || [];
    return urls.map((u) => u.replace(/[.,)]+$/, ""))
      .find((u) => !u.includes("news.google.") && !u.includes("google.com/rss")) || "";
  } catch { return ""; }
}

// Newer opaque tokens resolve through Google's own splash endpoint
// (data-n-a-sg / data-n-a-ts + batchexecute), the same route the app uses.
async function resolveNewsLink(link) {
  const direct = decodeNewsToken(link);
  if (direct) return direct;
  try {
    const token = (link.split("/articles/")[1] || "").split(/[?/]/)[0];
    if (!token) return "";
    const page = await fetchText(link, 4000);
    const au = page.text.match(/data-n-au="([^"]+)"/) || page.text.match(/data-n-au='([^']+)'/);
    if (au && /^https?:\/\//.test(au[1]) && !au[1].includes("news.google.")) return decodeEntities(au[1]);
    const sg = (page.text.match(/data-n-a-sg="([^"]+)"/) || [])[1];
    const ts = (page.text.match(/data-n-a-ts="([^"]+)"/) || [])[1];
    if (!sg || !ts) return "";
    const inner = `["garturlreq",[["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0],"${token}",${ts},"${sg}"]`;
    const freq = JSON.stringify([[["Fbv4je", inner]]]);
    const res = await fetch("https://news.google.com/_/DotsSplashUi/data/batchexecute", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "User-Agent": UA },
      body: new URLSearchParams({ "f.req": freq }),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return "";
    const text = await res.text();
    const urls = text.match(/https?:\\?\/\\?\/[^\s"'\\<>]+/g) || [];
    for (const raw of urls) {
      const url = raw.replace(/\\\//g, "/").replace(/[.,)]+$/, "");
      if (!url.includes("news.google.") && !url.includes("google.com")) return url;
    }
    return "";
  } catch { return ""; }
}

function parseRssItems(xml, publisher, limit = 12) {
  const out = [];
  const re = /<item>([\s\S]*?)<\/item>/g;
  let m;
  const field = (body, tag) => {
    const hit = body.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`));
    if (!hit) return "";
    return stripTags(hit[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).trim();
  };
  while ((m = re.exec(xml)) && out.length < limit) {
    const body = m[1];
    const title = field(body, "title");
    const link = field(body, "link");
    const sourceTag = body.match(/<source([^>]*)>([\s\S]*?)<\/source>/);
    const source = sourceTag ? stripTags(sourceTag[2]) : publisher;
    const date = formatNewsDate(field(body, "pubDate") || field(body, "dc:date"));
    const snippet = field(body, "description").slice(0, 320);
    if (!title || !/^https?:\/\//.test(link)) continue;
    const headline = source && title.endsWith(` - ${source}`)
      ? title.slice(0, -source.length - 3).trim() : title;
    out.push({
      title: headline.slice(0, 160), url: link,
      snippet: snippet || source, publisher: source || publisher, date,
    });
  }
  return out;
}

// Publisher RSS: deep article links with real dates, no opaque redirects.
// Verified live Dec 16: Youm7 + Al-Masry Al-Youm (Egypt), BBC + Al Jazeera +
// Guardian (world). DW is deliberately absent (video bulletins).
const EGYPT_FEEDS = [
  ["https://www.youm7.com/rss/SectionRss?SectionID=65", "اليوم السابع"],
  ["https://www.almasryalyoum.com/rss/rssfeeds", "المصري اليوم"],
];
const WORLD_FEEDS = [
  ["https://feeds.bbci.co.uk/news/world/rss.xml", "BBC News"],
  ["https://www.aljazeera.com/xml/rss/all.xml", "Al Jazeera"],
  ["https://www.theguardian.com/world/rss", "The Guardian"],
];

async function webSearch(query) {
  const q = encodeURIComponent(query);
  const arabic = /[\u0600-\u06FF]/.test(query);
  const newsQuery = isNewsQuery(query);
  const todayQuery = isTodayNewsQuery(query);
  const egyptQuery = isEgyptQuery(query);
  // Today's news must come back fresh and Egypt-edition (when:2d + EG).
  const newsText = todayQuery ? `${query} when:2d` : query;
  const nq = encodeURIComponent(newsText);
  const newsUrl = arabic
    ? `https://news.google.com/rss/search?q=${nq}&hl=ar&gl=EG&ceid=EG:ar`
    : egyptQuery
      ? `https://news.google.com/rss/search?q=${nq}&hl=en&gl=EG&ceid=EG:en`
      : `https://news.google.com/rss/search?q=${nq}&hl=en&gl=US&ceid=US:en`;
  const attempts = [];
  if (newsQuery && egyptQuery) {
    for (const [url, pub] of EGYPT_FEEDS) attempts.push([url, (x) => parseRssItems(x, pub)]);
  }
  if (newsQuery && !egyptQuery) {
    for (const [url, pub] of WORLD_FEEDS) attempts.push([url, (x) => parseRssItems(x, pub)]);
  }
  attempts.push([newsUrl, (x) => parseRssItems(x, "", 12)]);
  attempts.push([`https://www.startpage.com/sp/search?query=${q}`, parseStartpage]);
  attempts.push([`https://search.brave.com/search?q=${q}&source=web`, parseBrave]);
  attempts.push([`https://html.duckduckgo.com/html/?q=${q}`, parseDdg]);
  attempts.push([`https://www.bing.com/search?q=${q}&count=8`, parseBing]);

  // Engines race in parallel and merge (dated copies win): the old
  // first-nonempty-wins order returned Startpage section pages with no
  // dates and never reached Google News (Dec 16 3-tap test).
  const raced = await Promise.all(attempts.map(async ([url, parse], index) => {
    try {
      const page = await fetchText(url, index < attempts.length - 4 ? 8000 : 5000, DESKTOP_UA);
      if (page.status !== 200) return [];
      return parse(page.text);
    } catch (e) {
      console.error("waneesa-agent: search attempt failed", String(e && e.message || e));
      return [];
    }
  }));
  let results = raced.flat();
  // Resolve opaque Google News links in parallel (capped), drop the rest.
  const datedDeep = results.filter((r) => !r.url.includes("news.google.") &&
    r.date && !isRejectedSource(r.title, r.url, r.publisher)).length;
  const opaque = datedDeep >= 6 ? []
    : results.filter((r) => r.url.includes("news.google.")).slice(0, 6);
  if (opaque.length) {
    const resolved = await Promise.all(opaque.map(async (r) => {
      const real = await resolveNewsLink(r.url);
      return real ? { ...r, url: real } : null;
    }));
    results = results.filter((r) => !r.url.includes("news.google."))
      .concat(resolved.filter(Boolean));
  }
  const byUrl = new Map();
  for (const r of results) {
    if (!r.title || isRejectedSource(r.title, r.url, r.publisher)) continue;
    const dated = r.date ? r : { ...r, date: formatNewsDate(`${r.snippet} ${r.title}`) };
    const old = byUrl.get(dated.url);
    if (!old || (!old.date && dated.date) || (!old.snippet && dated.snippet)) {
      byUrl.set(dated.url, old && dated.date && !old.date
        ? { ...dated, snippet: old.snippet || dated.snippet } : dated);
    }
  }
  let merged = [...byUrl.values()];
  if (todayQuery) {
    // Hard freshness: dated-and-stale never settles a today report;
    // undated stays only as a read candidate for the app.
    merged = merged.filter((r) => {
      const age = dateAgeDays(r.date);
      return age === null || (age >= -1 && age <= 1);
    });
  }
  const egyptScore = (r) => {
    let score = 0;
    try {
      const host = new URL(r.url).hostname.toLowerCase().replace(/^www\./, "");
      if (["youm7.com", "almasryalyoum.com", "egypttoday.com", "ahram.org.eg",
        "shorouknews.com", "masrawy.com", "elwatannews.com", "dostor.org",
        "albawabhnews.com", "vetogate.com", "akhbarelyom.com", "dailynewsegypt.com",
        "egyptindependent.com", "madamasr.com"].some((h) => host === h || host.endsWith(`.${h}`))) score += 3;
      if (host.endsWith(".eg")) score += 2;
    } catch { /* filtered above */ }
    if (["egypt", "egyptian", "cairo", "suez", "مصر", "مصري", "القاهره"]
      .some((w) => normMatch(`${r.title} ${r.publisher} ${r.snippet}`).includes(normMatch(w)))) score += 2;
    return score;
  };
  // Service pages never lead the news (Dec 17 test): for a news query
  // that is not itself about a service topic, drop them when enough
  // real articles remain and sink them otherwise. The app re-ranks too,
  // so this only needs to stop the server handing them over first.
  const serviceQuery = isServiceQuery(query);
  if (newsQuery && !serviceQuery) {
    const articles = merged.filter((r) => !isServicePage(r.title, r.url, r.publisher));
    if (articles.length >= 3) merged = articles;
  }
  const servicePenalty = (r) =>
    newsQuery && !serviceQuery && isServicePage(r.title, r.url, r.publisher) ? 1 : 0;
  merged.sort((a, b) => {
    const fresh = (r) => {
      const age = dateAgeDays(r.date);
      return age === null ? 0 : age <= 0 ? 3 : age <= 1 ? 2 : age <= 7 ? 1 : 0;
    };
    return (servicePenalty(a) - servicePenalty(b)) ||
      (fresh(b) - fresh(a)) ||
      ((egyptQuery ? egyptScore(b) - egyptScore(a) : 0)) ||
      ((dateAgeDays(a.date) ?? 9999) - (dateAgeDays(b.date) ?? 9999));
  });
  return merged.slice(0, 10);
}

function htmlToText(html) {
  const title = stripTags((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "");
  const body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|article|section)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n");
  const text = stripTags(body.replace(/\n/g, " \n ")).replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n");
  return { title: title.slice(0, 200), text };
}

async function readPage(rawUrl) {
  const u = safePublicUrl(rawUrl);
  if (!u) return { ok: false, error: "invalid or non-public url" };
  const page = await fetchText(u.toString(), 15000);
  if (page.status !== 200) return { ok: false, error: `page returned ${page.status}`, url: page.finalUrl };
  const { title, text } = page.type.includes("text/plain")
    ? { title: "", text: page.text.replace(/\s+/g, " ").trim() }
    : htmlToText(page.text);
  return { ok: true, url: page.finalUrl, title, text: text.slice(0, 12000), truncated: text.length > 12000 };
}

async function llmOnce(messages, maxTokens = 900) {
  const { list } = await providers();
  for (const provider of list) {
    try {
      const res = await fetch(provider.url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${provider.key}` },
        body: JSON.stringify({ model: provider.model, messages, max_tokens: maxTokens, temperature: 0.3 }),
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) { await res.body?.cancel(); continue; }
      const text = await res.text();
      let data = null;
      try { data = stripReasoning(JSON.parse(text)); } catch { /* plain text */ }
      // 200-with-error-body (CoArena late errors) is a failure, and a
      // plain-text reply is still a usable answer for research steps.
      const content = data
        ? (data.error ? "" : data?.choices?.[0]?.message?.content || "")
        : text;
      if (String(content).trim()) return { content: String(content).trim(), provider: provider.name };
    } catch (e) { console.error("waneesa-agent: llm failed", String(e && e.message || e)); }
  }
  return { content: "", provider: "" };
}

const SENSITIVE = /(اشتر|شراء|ادفع|دفع|احجز|حجز|سجل دخول|تسجيل دخول|ابعت|أرسل|ارسل|buy|purchase|pay|checkout|book(ing)?|log ?in|sign ?in|send (an? )?(email|message)|transfer|order (it|now))/i;

async function agentSearch(req, device) {
  const body = await req.json().catch(() => null);
  const query = String(body?.query || "").trim().slice(0, 300);
  if (!query) return error(400, "query required", "query_required");
  const planInfo = await verifyPlus(req);
  const limit = planInfo.plan === "plus" ? PLUS_LIMIT : FREE_LIMIT;
  if (checkLimit(device, limit).over) return limitError(planInfo.plan, limit);
  const results = await webSearch(query);
  return json({ ok: results.length > 0, query, results });
}

async function agentFetch(req, device) {
  const body = await req.json().catch(() => null);
  const url = String(body?.url || "").trim().slice(0, 2000);
  if (!url) return error(400, "url required", "url_required");
  const planInfo = await verifyPlus(req);
  const limit = planInfo.plan === "plus" ? PLUS_LIMIT : FREE_LIMIT;
  if (checkLimit(device, limit).over) return limitError(planInfo.plan, limit);
  try {
    const page = await readPage(url);
    return json(page, page.ok ? 200 : 502);
  } catch (e) {
    return json({ ok: false, error: "could not open that link", detail: String(e && e.message || e) }, 502);
  }
}

// Computer task: plan -> search -> read top pages -> report, streamed as SSE
// step cards. Read-only; sensitive requests stop at the approval gate.
async function agentTask(req, device) {
  const body = await req.json().catch(() => null);
  const task = String(body?.task || "").trim().slice(0, 1000);
  // English by default; Arabic when the app asks for it or the task is Arabic.
  const lang = String(body?.lang || "").startsWith("ar") || /[\u0600-\u06FF]/.test(task) ? "ar" : "en";
  if (!task) return error(400, "task required", "task_required");
  const planInfo = await verifyPlus(req);
  const limit = planInfo.plan === "plus" ? PLUS_LIMIT : FREE_LIMIT;
  // A task stopped at the approval gate does no work and costs nothing.
  if (!SENSITIVE.test(task)) {
    // A computer task costs 3 daily units (plan + reads + report).
    let over = false;
    for (let i = 0; i < 3; i++) over = checkLimit(device, limit).over || over;
    if (over) return limitError(planInfo.plan, limit);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event, data) =>
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
      try {
        send("step", { kind: "start", task });
        if (SENSITIVE.test(task)) {
          send("approval_required", {
            kind: "approval_required",
            message_ar: "المهمة دي فيها إجراء حساس (شراء/دفع/حجز/دخول حساب/إرسال). كمبيوتر شودى بيبحث ويقرأ ويلخص بس، ومش بينفذ إجراءات حساسة من غير موافقتك الصريحة خطوة بخطوة. أقدر أبحث وأجهز لك كل حاجة لحد نقطة التنفيذ.",
            message_en: "This task involves a sensitive action (buying/paying/booking/logging in/sending). Shodi's computer only searches, reads and summarizes; it never executes sensitive actions without your explicit step-by-step approval. I can research and prepare everything up to the execution point.",
          });
          send("done", { ok: false, reason: "approval_required" });
          controller.close();
          return;
        }
        send("step", { kind: "planning" });
        const planRes = await llmOnce([
          { role: "system", content: "You plan web research. Reply with ONLY a JSON array of 1-3 short search queries (strings) that would answer the task. No other text." },
          { role: "user", content: task },
        ], 200);
        let queries = [];
        try { queries = JSON.parse(planRes.content.match(/\[[\s\S]*\]/)?.[0] || "[]").filter((q) => typeof q === "string").slice(0, 3); } catch { /* fall through */ }
        if (!queries.length) queries = [task.slice(0, 120)];
        send("step", { kind: "plan", queries });

        const seen = new Set();
        const results = [];
        for (const query of queries) {
          send("step", { kind: "searching", query });
          const found = await webSearch(query);
          for (const r of found) if (!seen.has(r.url)) { seen.add(r.url); results.push(r); }
          send("step", { kind: "searched", query, count: found.length });
        }
        if (!results.length) {
          send("done", { ok: false, reason: "no_results", message_ar: "ملقتش نتائج بحث حقيقية للمهمة دي دلوقتي، جرب صياغة تانية.", message_en: "No real search results found for this task right now; try rephrasing." });
          controller.close();
          return;
        }
        const sources = [];
        for (const r of results.slice(0, 3)) {
          send("step", { kind: "reading", url: r.url, title: r.title });
          try {
            const page = await readPage(r.url);
            if (page.ok && page.text.length > 200) sources.push({ ...r, text: page.text.slice(0, 5000) });
          } catch { /* snippet still usable */ }
        }
        const evidence = (sources.length ? sources : results.slice(0, 5).map((r) => ({ ...r, text: r.snippet })))
          .map((s, i) => `[${i + 1}] ${s.title}\n${s.url}\n${s.text}`).join("\n\n---\n\n");
        send("step", { kind: "writing" });
        const report = await llmOnce([
          {
            role: "system",
            content: lang === "ar"
              ? "أنت كمبيوتر شودى. اكتب تقريرًا قصيرًا واضحًا بالمصري البسيط يجاوب المهمة من المصادر بس، من غير اختراع. اذكر أرقام المصادر [1] جنب كل معلومة مهمة، واختم بقائمة المصادر بروابطها. لو المصادر مش كفاية قول كده بصراحة."
              : "You are Shodi's computer. Write a short clear report answering the task from the sources only, no invention. Cite [1] next to key facts and end with the source list with links. If sources are insufficient, say so honestly.",
          },
          { role: "user", content: `Task: ${task}\n\nSources:\n${evidence}` },
        ], 1200);
        send("report", {
          ok: Boolean(report.content),
          report: report.content,
          sources: results.slice(0, 5).map((r) => ({ title: r.title, url: r.url, publisher: r.publisher || "", date: r.date || "" })),
          provider: report.provider,
        });
        send("done", { ok: Boolean(report.content) });
      } catch (e) {
        send("done", { ok: false, reason: "error", detail: String(e && e.message || e) });
      }
      controller.close();
    },
  });
  return new Response(stream, {
    status: 200,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Waneesa-Plan-Applied": planInfo.plan },
  });
}


// ---- Composio integrations (real connected apps, read-only execution) ----
// Key: waneesa_provider_api_keys (provider='composio') in Supabase Apps 1
// first, COMPOSIO_API_KEY env only as fallback (see composioKey above).
// The key never leaves
// the server. Identity: the unified Ceyo account when signed in
// (X-Ceyo-Access-Token -> entitlement userId, hashed), else the app's
// anonymous device id (same Bearer as chat) hashed to a stable Composio
// user_id; strictly owner-filtered on every read/use. Execution is read-only:
// only FETCH/GET/LIST/SEARCH/READ tools run; anything else needs an
// approval flow that does not exist yet, so it is refused honestly.
const COMPOSIO_BASE = "https://backend.composio.dev/api/v3.1";
const CONNECTED_CALLBACK = "https://her-proxy.vercel.app/connected";

class ComposioError extends Error {
  constructor(status) {
    super(`composio ${status}`);
    this.status = status;
  }
}

async function composioFetch(path, method = "GET", body) {
  const key = await composioKey();
  if (!key) throw new ComposioError(0); // not configured
  const res = await fetch(`${COMPOSIO_BASE}${path}`, {
    method,
    headers: { "x-api-key": key, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    await res.body?.cancel();
    console.error(`waneesa-integrations: composio ${method} ${path.split("?")[0]} -> ${res.status}`);
    throw new ComposioError(res.status);
  }
  return res.status === 204 ? {} : res.json();
}

function composioFailure(e) {
  if (e instanceof ComposioError && e.status === 0) {
    return json({
      configured: false,
      code: "composio_not_configured",
      error: { code: "composio_not_configured", message: "Integrations are not configured on the server yet.", message_ar: "التكاملات لسه مش مفعّلة على السيرفر.", message_en: "Integrations are not configured on the server yet.", type: "waneesa_proxy_error" },
    }, 503);
  }
  const status = e instanceof ComposioError ? e.status : 502;
  const code = status === 401 || status === 403 ? "composio_auth_failed"
    : status === 429 ? "composio_rate_limited" : "composio_error";
  return json({
    configured: true,
    code,
    error: { code, message: "The integrations service could not complete that request.", message_ar: "خدمة التكاملات مقدرتش تكمل الطلب ده دلوقتي.", message_en: "The integrations service could not complete that request.", type: "waneesa_proxy_error" },
  }, status === 429 ? 429 : 502);
}

async function composioUserId(device) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(device));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `waneesa_${hex.slice(0, 32)}`;
}

// Unified account identity: when the app sends its Ceyo access token,
// integrations belong to the Ceyo account (stable userId from the
// entitlement endpoint, hashed) so they follow the user across devices.
// Accounts connected earlier under the anonymous device id stay visible
// and usable (legacy identity is merged in, never orphaned); new
// connections are created under the account identity. Without a Ceyo
// sign-in, behavior is exactly the old per-device identity.
async function composioIdentities(req, device) {
  const deviceId = await composioUserId(device);
  const cross = req ? await verifyCeyoCross(req) : null;
  if (!cross?.userId) return { primary: deviceId, all: [deviceId] };
  const digest = await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode(`ceyo:${cross.userId}`));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const accountId = `ceyo_${hex.slice(0, 32)}`;
  return { primary: accountId, all: [accountId, deviceId] };
}

// Catalogue app ids -> Composio toolkit slugs (same mapping discipline as
// our other product so account matching can never drift from connect).
const TOOLKIT_ALIASES = {
  google_sheets: "googlesheets",
  google_docs: "googledocs",
  google_calendar: "googlecalendar",
  google_drive: "googledrive",
  google_forms: "googleforms",
  microsoft_outlook: "outlook",
  airtable_oauth: "airtable",
  shopify_developer_app: "shopify",
  youtube_data_api: "youtube",
  facebook_pages: "facebook",
  instagram_business: "instagram",
};
const toolkitSlug = (app) => {
  const raw = String(app || "").trim().toLowerCase();
  return TOOLKIT_ALIASES[raw] || raw.replace(/[^a-z0-9]/g, "");
};

const OAUTH_SCHEMES = ["OAUTH1", "OAUTH2"];
const schemeNames = (raw) => (Array.isArray(raw) ? raw : [])
  .map((s) => String(typeof s === "string" ? s : s?.name || s?.type || s?.auth_scheme || ""))
  .filter(Boolean);
// OAuth-only with no Composio-managed app: connecting needs the user's own
// developer-app client id/secret, which this app does not collect yet.
const isOAuthOnly = (schemes, managed) => {
  const upper = schemes.map((s) => s.toUpperCase());
  return upper.length > 0 && upper.every((s) => OAUTH_SCHEMES.includes(s)) &&
    !(managed && managed.length > 0);
};

function mapToolkit(t) {
  const slug = String(t?.slug || "").trim().toLowerCase();
  if (!slug) return null;
  const meta = t.meta || {};
  const schemes = schemeNames(t.auth_schemes);
  const managed = Array.isArray(t.composio_managed_auth_schemes)
    ? schemeNames(t.composio_managed_auth_schemes) : null;
  const authType = t.no_auth === true ? "no_auth"
    : managed && managed.length > 0 ? "managed"
    : isOAuthOnly(schemes, managed) ? "oauth_app" : "own_credentials";
  const available = authType === "managed" || authType === "no_auth" ||
    schemes.length > 0 ||
    (t.auth_schemes === undefined && t.composio_managed_auth_schemes === undefined);
  return {
    slug,
    name: String(t.name || slug),
    description: String(meta.description || t.description || "").slice(0, 200),
    logo: typeof meta.logo === "string" && meta.logo.startsWith("https://")
      ? meta.logo : `https://logos.composio.dev/api/${slug}`,
    authType,
    available,
  };
}

const POPULARITY = new Map(["gmail", "googlecalendar", "googledrive", "whatsapp", "telegram", "slack", "notion", "googlesheets", "googledocs", "github", "youtube", "instagram", "facebook", "twitter", "linkedin", "spotify", "discord", "zoom", "outlook", "microsoft_teams", "trello", "asana", "jira", "linear", "dropbox", "airtable", "hubspot", "salesforce", "stripe", "shopify", "figma", "reddit", "todoist", "calendly", "zapier", "make", "canva", "wordpress", "mailchimp", "supabase", "vercel", "openai", "tiktok", "pinterest", "twitch", "paypal", "amazon", "netflix", "gitlab", "docker", "firebase", "zendesk", "intercom", "twilio", "sendgrid", "clickup", "monday", "miro", "confluence", "onedrive", "box", "evernote", "medium", "substack", "quickbooks", "zoho", "pipedrive", "bitbucket", "postman", "sentry", "cloudflare", "netlify", "mongodb", "postgresql", "mysql", "redis", "contentful", "ghost", "patreon", "gumroad", "xero", "webflow", "typeform", "auth0", "datadog", "heroku", "digitalocean", "algolia", "etsy", "ebay", "snapchat", "messenger", "signal", "soundcloud", "vimeo"].map((s,i)=>[s,i]));
let catalogCache = { at: 0, items: null };
const CATALOG_CACHE_MS = 6 * 60 * 60 * 1000;
async function composioCatalog() {
  if (catalogCache.items && Date.now() - catalogCache.at < CATALOG_CACHE_MS) {
    return catalogCache.items;
  }
  const bySlug = new Map();
  let cursor = "";
  for (let page = 0; page < 30; page++) {
    const result = await composioFetch(
      `/toolkits?limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    for (const raw of result.items || []) {
      const item = mapToolkit(raw);
      if (item && !bySlug.has(item.slug)) bySlug.set(item.slug, item);
    }
    cursor = String(result.next_cursor || "");
    if (!cursor) break;
  }
  const items = [...bySlug.values()].sort((a,b)=>((POPULARITY.get(a.slug)??1e9)-(POPULARITY.get(b.slug)??1e9))||a.name.localeCompare(b.name));
  if (items.length) catalogCache = { at: Date.now(), items };
  return items;
}

async function integrationsCatalog(url) {
  if (!(await composioKey())) return json({ configured: false, items: [] });
  try {
    const all = await composioCatalog();
    const q = String(url.searchParams.get("q") || "").trim().toLowerCase().slice(0, 100);
    const matched = q
      ? all.filter((i) => i.slug.includes(q) || i.name.toLowerCase().includes(q) ||
          i.description.toLowerCase().includes(q))
      : all;
    return json({ configured: true, items: matched.slice(0, 2000) });
  } catch (e) {
    return composioFailure(e);
  }
}

async function composioAccounts(userId) {
  const items = [];
  let cursor = "";
  for (let page = 0; page < 5; page++) {
    const result = await composioFetch(
      `/connected_accounts?user_ids=${encodeURIComponent(userId)}&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`);
    // Strict owner match: never show/use an account Composio does not say
    // belongs to this exact user.
    for (const a of result.items || []) {
      if ((a.user_id || a.userId || a.entity_id) !== userId) continue;
      const item = {
        id: String(a.id || ""),
        app: toolkitSlug(String(a.toolkit?.slug || a.toolkit_slug || a.appName || "")),
        label: String(a.data?.email || a.data?.name || a.alias || a.name || a.id || ""),
        status: String(a.status || "").toUpperCase(),
        owner: userId,
      };
      if (item.id && item.app) items.push(item);
    }
    cursor = String(result.next_cursor || "");
    if (!cursor) break;
  }
  return items;
}

// Accounts across the account + legacy device identities, deduped.
async function composioAllAccounts(req, device) {
  const { all } = await composioIdentities(req, device);
  const byId = new Map();
  for (const userId of all) {
    for (const item of await composioAccounts(userId)) {
      if (!byId.has(item.id)) byId.set(item.id, item);
    }
  }
  return [...byId.values()];
}

async function integrationsAccounts(req, device) {
  if (!(await composioKey())) return json({ configured: false, items: [] });
  if (integrationThrottled(device)) return throttled();
  try {
    const items = (await composioAllAccounts(req, device))
      .map(({ owner, ...item }) => item);
    return json({ configured: true, items });
  } catch (e) {
    return composioFailure(e);
  }
}

const DEFAULT_OAUTH_FIELDS = [
  { name: "client_id", label: "Client ID" },
  { name: "client_secret", label: "Client Secret", secret: true },
];
function oauthFieldsOf(t) {
  const raw = t?.auth_config_fields || t?.credential_fields || t?.fields;
  if (Array.isArray(raw)) {
    const fields = raw.map((f) => {
      const name = String(typeof f === "string" ? f : f?.name || f?.key || "").trim();
      if (!name) return null;
      return {
        name,
        label: String(f?.label || f?.display_name || name),
        ...(/secret|password|token/i.test(name) ? { secret: true } : {}),
      };
    }).filter(Boolean);
    if (fields.length) return fields;
  }
  return DEFAULT_OAUTH_FIELDS;
}

async function toolkitDetail(slug) {
  const detail = await composioFetch(`/toolkits/${encodeURIComponent(slug)}`);
  const t = detail?.toolkit || detail || {};
  return {
    schemes: schemeNames(t.auth_schemes),
    managedSchemes: Array.isArray(t.composio_managed_auth_schemes)
      ? schemeNames(t.composio_managed_auth_schemes) : null,
    noAuth: t.no_auth === true,
    fields: oauthFieldsOf(t),
  };
}

async function tryCreateAuthConfig(slug, authConfig) {
  const created = await composioFetch("/auth_configs", "POST", {
    toolkit: { slug }, auth_config: authConfig,
  });
  return created.auth_config?.id ? created.auth_config : null;
}

// Managed auth first; own-key toolkits reject it, so fall back to a custom
// auth config whose hosted page lets the user enter their own key.
async function createAuthConfig(slug, detail) {
  const schemes = detail?.schemes || [];
  const managedSchemes = detail?.managedSchemes ?? null;
  if (!managedSchemes || managedSchemes.length > 0 || detail?.noAuth) {
    try {
      const config = await tryCreateAuthConfig(slug, {
        type: "use_composio_managed_auth", credentials: {}, restrict_to_following_tools: [],
      });
      if (config) return config;
    } catch (e) {
      if (e instanceof ComposioError && (e.status === 0 || e.status === 401)) throw e;
    }
  }
  const scheme = ["API_KEY", "BEARER_TOKEN"].find((s) => schemes.includes(s)) ||
    schemes.find((s) => !OAUTH_SCHEMES.includes(s.toUpperCase()));
  if (scheme) {
    try {
      const config = await tryCreateAuthConfig(slug, {
        type: "use_custom_auth", authScheme: scheme, credentials: {},
        restrict_to_following_tools: [],
      });
      if (config) return config;
    } catch (e) {
      if (e instanceof ComposioError && (e.status === 0 || e.status === 401)) throw e;
    }
  }
  return null;
}

// Light per-device throttle for connect/execute/disconnect (in-memory).
const integrationHits = new Map();
function integrationThrottled(device) {
  const now = Date.now();
  const recent = (integrationHits.get(device) || []).filter((at) => now - at < 60_000);
  if (recent.length >= 60) return true;
  recent.push(now);
  integrationHits.set(device, recent);
  return false;
}
const throttled = () => json({
  code: "rate_limited",
  error: { code: "rate_limited", message: "Too many integration requests. Wait a minute and try again.", message_ar: "طلبات تكاملات كتير. استنى دقيقة وجرّب تاني.", message_en: "Too many integration requests. Wait a minute and try again.", type: "waneesa_proxy_error" },
}, 429);

async function integrationsConnect(req, device) {
  if (!(await composioKey())) return composioFailure(new ComposioError(0));
  if (integrationThrottled(device)) return throttled();
  const body = await req.json().catch(() => null);
  const slug = toolkitSlug(body?.app);
  if (!slug || slug.length > 100) return error(400, "app required", "app_required");
  try {
    let detail = null;
    try {
      detail = await toolkitDetail(slug);
    } catch (e) {
      if (e instanceof ComposioError && (e.status === 0 || e.status === 401)) throw e;
      if (e instanceof ComposioError && e.status === 404) {
        return error(404, "unknown app", "unknown_app");
      }
      // Detail lookup only routes OAuth-only toolkits; shared flow decides.
    }
    if (detail && isOAuthOnly(detail.schemes, detail.managedSchemes)) {
      // Honest: this app needs the user's own OAuth developer app, which
      // Shodi does not collect yet. Never fake a connect link.
      return json({ needsOAuthApp: { slug, fields: detail.fields } });
    }
    const configs = await composioFetch(
      `/auth_configs?toolkit_slug=${encodeURIComponent(slug)}`);
    // Reuse a shared config (managed or custom key), never a per-user
    // OAuth config created for someone else (named *-u-<hash>-<slug>).
    let config = (configs.items || []).find((c) =>
      toolkitSlug(c.toolkit?.slug || "") === slug && c.status !== "DISABLED" &&
      !/^[a-z]+-u-/.test(String(c.name || "")));
    if (!config) config = await createAuthConfig(slug, detail);
    if (!config?.id) {
      return json({
        code: "connect_unavailable",
        error: { code: "connect_unavailable", message: "This app can't be connected yet.", message_ar: "التطبيق ده لسه مش قابل للتوصيل.", message_en: "This app can't be connected yet.", type: "waneesa_proxy_error" },
      }, 422);
    }
    const { primary: userId } = await composioIdentities(req, device);
    const result = await composioFetch("/connected_accounts/link", "POST", {
      auth_config_id: config.id,
      user_id: userId,
      alias: `${slug}-${crypto.randomUUID().slice(0, 8)}`,
      callback_url: `${CONNECTED_CALLBACK}?app=${encodeURIComponent(slug)}`,
    });
    const link = result.link || result.redirect_url;
    if (typeof link !== "string" || !link.startsWith("https://")) {
      return composioFailure(new ComposioError(502));
    }
    return json({ url: link });
  } catch (e) {
    return composioFailure(e);
  }
}

async function integrationsDisconnect(req, device) {
  if (!(await composioKey())) return composioFailure(new ComposioError(0));
  if (integrationThrottled(device)) return throttled();
  const body = await req.json().catch(() => null);
  const accountId = String(body?.accountId || "").trim();
  if (!accountId || accountId.length > 200) {
    return error(400, "accountId required", "account_id_required");
  }
  try {
    const owned = (await composioAllAccounts(req, device)).find((a) => a.id === accountId);
    if (!owned) return error(404, "account not found", "account_not_found");
    await composioFetch(`/connected_accounts/${encodeURIComponent(accountId)}`, "DELETE");
    return json({ ok: true });
  } catch (e) {
    return composioFailure(e);
  }
}

// Read-only guard: a tool runs only when its slug carries a read verb and
// no write verb. Everything else waits for an approval flow.
const READ_VERBS = new Set(["FETCH", "GET", "LIST", "SEARCH", "READ"]);
const WRITE_VERBS = new Set(["CREATE", "UPDATE", "DELETE", "SEND", "POST", "PUT",
  "PATCH", "INSERT", "REMOVE", "ADD", "EDIT", "UPLOAD", "MOVE", "REPLY",
  "FORWARD", "SET", "WRITE", "CANCEL", "APPROVE", "REJECT", "INVITE", "SHARE",
  // Write actions hiding behind a read verb: GMAIL_MARK_AS_READ contains
  // READ but changes state; same family below must never auto-run.
  "MARK", "ARCHIVE", "TRASH", "STAR", "UNSTAR", "LABEL", "MODIFY", "CHANGE",
  "MANAGE", "REVOKE", "ENABLE", "DISABLE", "TRIGGER", "IMPORT", "SYNC",
  "SUBMIT", "PUBLISH", "SCHEDULE", "BOOK", "PAY", "CHARGE", "REFUND",
  "TRANSFER", "GRANT", "BLOCK", "UNBLOCK", "FOLLOW", "UNFOLLOW", "LIKE",
  "COMMENT", "REACT", "VOTE", "PROCESS", "EXECUTE", "RUN", "CALL", "MERGE",
  "CLOSE", "REOPEN", "ASSIGN", "RENAME", "DUPLICATE", "RESTORE", "PURGE"]);
function isReadOnlyTool(toolSlug) {
  const tokens = String(toolSlug || "").toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  return tokens.some((t) => READ_VERBS.has(t)) && !tokens.some((t) => WRITE_VERBS.has(t));
}

async function integrationsTools(url, device) {
  if (!(await composioKey())) return json({ configured: false, items: [] });
  if (integrationThrottled(device)) return throttled();
  const slug = toolkitSlug(url.searchParams.get("app"));
  if (!slug || slug.length > 100) return error(400, "app required", "app_required");
  try {
    const result = await composioFetch(
      `/tools?toolkit_slug=${encodeURIComponent(slug)}&limit=100`);
    const items = (result.items || [])
      .map((t) => ({
        slug: String(t.slug || ""),
        name: String(t.name || t.slug || ""),
        description: String(t.description || "").slice(0, 300),
        readOnly: isReadOnlyTool(t.slug),
      }))
      .filter((t) => t.slug)
      .slice(0, 100);
    return json({ configured: true, items });
  } catch (e) {
    return composioFailure(e);
  }
}

async function integrationsExecute(req, device) {
  if (!(await composioKey())) return composioFailure(new ComposioError(0));
  if (integrationThrottled(device)) return throttled();
  const body = await req.json().catch(() => null);
  const accountId = String(body?.accountId || "").trim();
  const tool = String(body?.tool || "").trim();
  const args = body?.arguments === undefined ? {} : body.arguments;
  if (!accountId || accountId.length > 200) {
    return error(400, "accountId required", "account_id_required");
  }
  if (!tool || tool.length > 200) return error(400, "tool required", "tool_required");
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    return error(400, "arguments must be an object", "arguments_invalid");
  }
  if (JSON.stringify(args).length > 100_000) {
    return error(413, "arguments too large", "arguments_too_large");
  }
  try {
    const account = (await composioAllAccounts(req, device)).find((a) => a.id === accountId);
    if (!account) return error(404, "account not found", "account_not_found");
    if (account.status && account.status !== "ACTIVE") {
      return json({
        code: "account_not_active",
        error: { code: "account_not_active", message: "This account is not active. Reconnect it and try again.", message_ar: "الحساب ده مش نشط. وصّله من جديد وجرّب تاني.", message_en: "This account is not active. Reconnect it and try again.", type: "waneesa_proxy_error" },
      }, 409);
    }
    if (!isReadOnlyTool(tool)) {
      return json({
        code: "approval_required",
        error: { code: "approval_required", message: "This action changes something and needs your approval first.", message_ar: "الإجراء ده بيغيّر حاجة ومحتاج موافقتك الأول.", message_en: "This action changes something and needs your approval first.", type: "waneesa_proxy_error" },
      }, 403);
    }
    const metadata = await composioFetch(`/tools/${encodeURIComponent(tool)}`);
    const toolApp = toolkitSlug(metadata.toolkit?.slug || metadata.toolkit_slug || "");
    if (!toolApp || toolApp !== account.app) {
      return json({
        code: "tool_mismatch",
        error: { code: "tool_mismatch", message: "That tool does not belong to this account's app.", message_ar: "الأداة دي مش بتاعة تطبيق الحساب ده.", message_en: "That tool does not belong to this account's app.", type: "waneesa_proxy_error" },
      }, 403);
    }
    const result = await composioFetch(
      `/tools/execute/${encodeURIComponent(tool)}`, "POST",
      { connected_account_id: account.id, user_id: account.owner, arguments: args });
    if (result.successful === false) {
      return json({
        ok: false,
        code: "tool_failed",
        error: { code: "tool_failed", message: "The app could not complete that read.", message_ar: "التطبيق مقدرش يكمل القراءة دي.", message_en: "The app could not complete that read.", type: "waneesa_proxy_error" },
      }, 502);
    }
    return json({ ok: true, data: result.data !== undefined ? result.data : result });
  } catch (e) {
    return composioFailure(e);
  }
}

// OAuth callback landing: bounce back into the app via its deep link.
function connectedPage(url) {
  const slug = toolkitSlug(url.searchParams.get("app")).slice(0, 100);
  const deepLink = `si.ceyo.waneesa://connected${slug ? `?app=${encodeURIComponent(slug)}` : ""}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Shodi — Connected</title>
<meta http-equiv="refresh" content="0;url=${deepLink}">
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#101820;color:#fff;text-align:center;padding:24px} a{color:#fff;background:#2e4256;padding:14px 28px;border-radius:999px;text-decoration:none;display:inline-block;margin-top:16px}</style>
</head><body><main>
<h1>Connected ✓</h1>
<p>تم التوصيل. ارجع لشودى عشان تكمل.<br>Connected. Returning you to Shodi…</p>
<a href="${deepLink}">Open Shodi / افتح شودى</a>
<script>location.replace(${JSON.stringify(deepLink)});</script>
</main></body></html>`;
  return new Response(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}


// ---- Keenable / Murf / FutureAGI (pool-first keys, env fallback) ----
// Inserting active pool rows is the enable switch: no separate env flag,
// so /health booleans and route behavior can never disagree. Do not
// insert FutureAGI rows until its billing/card step is approved.
async function extJson(url, headers, body) {
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });
    const j = await r.json().catch(() => null);
    return r.ok && j !== null ? json(j) : error(502, "upstream failed", "upstream_failed");
  } catch (e) {
    console.error("waneesa-proxy: upstream call failed", String(e && e.message || e));
    return error(502, "upstream failed", "upstream_failed");
  }
}

async function keenableSearch(req) {
  const k = await keenableKey();
  if (!k) return error(503, "keenable not configured", "not_configured");
  const b = await req.json().catch(() => ({}));
  const query = String(b?.query || "").slice(0, 500);
  if (!query.trim()) return error(400, "query required", "query_required");
  return extJson("https://api.keenable.ai/v1/search", { "X-API-Key": k }, {
    query,
    max_results: Math.min(Math.max(Number(b?.max_results) || 8, 1), 20),
    mode: "realtime",
  });
}

async function murfTts(req) {
  const k = await murfKey();
  if (!k) return error(503, "murf not configured", "not_configured");
  const b = await req.json().catch(() => ({}));
  const voiceId = b?.voiceId || env("MURF_VOICE_ID");
  if (!voiceId) return error(400, "voiceId required", "voice_required");
  return extJson("https://api.murf.ai/v1/speech/generate", { "api-key": k }, {
    text: String(b?.text || "").slice(0, 3000),
    voiceId,
    format: "WAV",
    channelType: "MONO",
    sampleRate: 24000,
    ...(b?.locale ? { locale: b.locale } : {}),
  });
}

async function futureEval(req) {
  const { key, secret } = await futureAgiKeys();
  if (!key || !secret) return error(503, "future agi not configured", "not_configured");
  const b = await req.json().catch(() => ({}));
  return extJson("https://api.futureagi.com/sdk/api/v1/new-eval/",
    { "X-Api-Key": key, "X-Secret-Key": secret },
    { eval_name: b?.eval_name, inputs: b?.inputs || {}, is_async: true });
}

// ---- Ceyo cross master: POST /v1/ceyo/agent | /v1/ceyo/entitlement ----
// Forwards to Ceyo's master endpoint with the cross master key from the
// Supabase pool (provider="ceyo_master_api_key", env fallback) and the
// signed-in user's token from X-Ceyo-Access-Token. Fail closed with 503
// when either is missing: the master key never leaves the server, the
// user token is never logged, and there is no anonymous master access.
// The route name travels as body.action (route wins over any client
// value) and x-ceyo-cross-action, so upstream can dispatch agent vs
// entitlement on one endpoint. Upstream status/body pass through.
const CEYO_CROSS_MASTER_URL = "https://app.ceyo.si/api/cross/master";
async function ceyoMasterForward(req, action) {
  const userToken = String(req.headers.get("X-Ceyo-Access-Token") || "").trim();
  if (!userToken || userToken.length > 8192) {
    return error(503, "ceyo user token required", "ceyo_user_token_required");
  }
  const masterKey = await ceyoMasterKey();
  if (!masterKey) {
    return error(503, "ceyo master not configured", "ceyo_master_not_configured");
  }
  const raw = await req.text();
  if (raw.length > 2_000_000) return error(413, "request too large", "request_too_large");
  let body = {};
  if (raw.trim()) {
    try { body = JSON.parse(raw); } catch { return error(400, "invalid JSON", "invalid_json"); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return error(400, "JSON object body required", "invalid_json");
    }
  }
  try {
    const res = await fetch(CEYO_CROSS_MASTER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-ceyo-master-key": masterKey,
        "x-ceyo-user-token": userToken,
        "x-ceyo-cross-action": action,
      },
      body: JSON.stringify({ ...body, action }),
      signal: AbortSignal.timeout(90000),
    });
    const text = await res.text();
    return new Response(text, {
      status: res.status,
      headers: {
        "Content-Type": res.headers.get("Content-Type") || "application/json",
        "Cache-Control": "no-store",
        "X-Waneesa-Ceyo-Action": action,
      },
    });
  } catch (e) {
    console.error("waneesa-proxy: ceyo master forward failed", String(e && e.message || e));
    return error(502, "ceyo master unreachable", "ceyo_master_unreachable");
  }
}

// ---- Shodi's own Google sign-in (separate from Ceyo) ----
// GET /auth/google -> Google OAuth (SHODI_GOOGLE_CLIENT_ID/SECRET env or
// pool rows shodi_google_client_id / shodi_google_client_secret).
// Callback exchanges the code server-side, reads the verified email,
// mints a Shodi session and returns it via the app deep link.
async function shodiGoogleCreds() {
  const [id, secret] = await Promise.all([
    poolFirstKey("shodi_google_client_id", "SHODI_GOOGLE_CLIENT_ID"),
    poolFirstKey("shodi_google_client_secret", "SHODI_GOOGLE_CLIENT_SECRET"),
  ]);
  return { id, secret };
}
async function shodiGoogleStart(url) {
  const { id } = await shodiGoogleCreds();
  if (!id) {
    // Fallback: Supabase Auth holds the Shodi Google client (installed
    // Dec 18) — authorize through it, callback page posts the token
    // back to /auth/google/session for server-side verification.
    const base = envAny("SUPABASE_URL", "CEYO_SUPABASE_URL").replace(/\/+$/, "");
    if (!base) return error(503, "Shodi Google sign-in is being set up", "shodi_google_not_configured");
    const params = new URLSearchParams({
      provider: "google",
      redirect_to: `${url.origin}/auth/google/callback`,
    });
    return Response.redirect(`${base}/auth/v1/authorize?${params}`, 302);
  }
  const redirect = `${url.origin}/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: id, redirect_uri: redirect, response_type: "code",
    scope: "openid email profile", access_type: "online", prompt: "select_account",
  });
  return Response.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`, 302);
}

// Native Android sign-in: the app gets a Google ID token from Credential
// Manager (device Google accounts, no browser) and posts it here. Verify
// with Google, audience must be Shodi's web client, then mint a session.
const SHODI_GOOGLE_WEB_CLIENT_ID =
  "1045945990485-i18oa17s69q7b8ih18vgpfh5phq0rhvg.apps.googleusercontent.com";
async function shodiGoogleNative(req) {
  let body = {};
  try { body = await req.json(); } catch {}
  const idToken = String(body.id_token || "");
  if (!idToken) { console.error("waneesa-proxy: google native no_token"); return error(401, "Google sign-in failed", "google_native_no_token"); }
  const { id } = await shodiGoogleCreds();
  // The app always requests a token for Shodi's own web client, so that
  // audience must always pass — a pool/env id for the web OAuth flow
  // must never override it and reject every native sign-in.
  const expectedAuds = new Set([SHODI_GOOGLE_WEB_CLIENT_ID, id].filter(Boolean));
  const res = await fetch(
    `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`,
  );
  if (!res.ok) { console.error("waneesa-proxy: google native tokeninfo", res.status); return error(401, "Google sign-in failed", "google_native_tokeninfo_" + res.status); }
  const info = await res.json();
  const issOk = info.iss === "accounts.google.com" || info.iss === "https://accounts.google.com";
  if (!issOk || !expectedAuds.has(info.aud) || !info.email ||
      String(info.email_verified) !== "true") {
    const why = !issOk ? "iss" : !expectedAuds.has(info.aud) ? "aud" : !info.email ? "email" : "unverified";
    console.error("waneesa-proxy: google native claims", why);
    return error(401, "Google sign-in failed", "google_native_claims_" + why);
  }
  console.error("waneesa-proxy: google native ok");
  const session = crypto.randomUUID() + "." + crypto.randomUUID();
  return json({ ok: true, email: info.email, session });
}


// Verify a Supabase access token directly against the project JWKS.
// Fallback when /auth/v1/user rejects the configured apikey type.
async function verifySupabaseJwtEmail(base, token) {
  try {
    const [h, p, s] = token.split(".");
    if (!h || !p || !s) return "";
    const dec = (x) => JSON.parse(Buffer.from(x.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString());
    const header = dec(h), claims = dec(p);
    if (claims.iss !== `${base}/auth/v1` || claims.exp * 1000 < Date.now()) return "";
    const jwks = await (await fetch(`${base}/auth/v1/.well-known/jwks.json`)).json();
    const jwk = (jwks.keys || []).find((k) => k.kid === header.kid);
    if (!jwk) return "";
    const alg = header.alg === "ES256"
      ? { name: "ECDSA", namedCurve: "P-256" }
      : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
    const key = await crypto.subtle.importKey("jwk", jwk, alg, false, ["verify"]);
    const sig = Buffer.from(s.replace(/-/g, "+").replace(/_/g, "/"), "base64");
    const verifyAlg = header.alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : alg;
    const ok = await crypto.subtle.verify(verifyAlg, key, sig, Buffer.from(`${h}.${p}`));
    return ok ? (claims.email || claims.user_metadata?.email || "") : "";
  } catch { return ""; }
}

async function shodiGoogleSession(req) {
  let body = {};
  try { body = await req.json(); } catch {}
  const access = String(body.access_token || "");
  const base = envAny("SUPABASE_URL", "CEYO_SUPABASE_URL").replace(/\/+$/, "");
  const serviceKey = envAny("SUPABASE_SERVICE_ROLE_KEY", "CEYO_SERVICE_ROLE_KEY", "SUPABASE_SERVICE_KEY");
  if (!access || !base) { console.error("waneesa-proxy: google session", !access ? "no_token" : "no_base"); return error(401, "Google sign-in failed", !access ? "google_session_no_token" : "google_session_no_base"); }
  let email = "";
  if (serviceKey) {
    const res = await fetch(`${base}/auth/v1/user`, {
      headers: { apikey: serviceKey, Authorization: `Bearer ${access}` },
    });
    if (res.ok) {
      const user = await res.json();
      email = user.email || user.user_metadata?.email || "";
    }
  }
  if (!email) email = await verifySupabaseJwtEmail(base, access);
  if (!email) { console.error("waneesa-proxy: google session verify_failed"); return error(401, "Google sign-in failed", "google_session_verify_failed"); }
  console.error("waneesa-proxy: google session ok");
  const session = crypto.randomUUID() + "." + crypto.randomUUID();
  return json({ ok: true, email, deep_link: `si.ceyo.waneesa://auth/callback?shodi_session=${encodeURIComponent(session)}&email=${encodeURIComponent(email)}` });
}
async function shodiGoogleCallback(url) {
  const code = url.searchParams.get("code") || "";
  if (!code) {
    // Supabase implicit flow returns tokens in the URL fragment,
    // which only the browser sees — this page posts it to the
    // session endpoint and follows the returned deep link.
    return new Response(
      `<!doctype html><meta charset="utf-8"><title>Shodi</title>` +
      `<body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#101820;color:#fff;text-align:center">` +
      `<div><h1>Shodi</h1><p id="m">Signing in…</p><p><a id="open" style="display:none;background:#433597;color:#fff;padding:14px 28px;border-radius:999px;text-decoration:none;font-weight:600" href="#">Open Shodi</a></p></div><script>` +
      `const h=new URLSearchParams(location.hash.slice(1));` +
      `fetch("/auth/google/session",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({access_token:h.get("access_token")||""})})` +
      // Chrome blocks script-driven custom-scheme navigation without a
      // user gesture, so always show a real tap target as well as
      // trying the automatic return.
      `.then(r=>r.json()).then(d=>{if(d.deep_link){const a=document.getElementById("open");a.href=d.deep_link;a.style.display="inline-block";document.getElementById("m").textContent="Signed in. Returning to the app…";location.href=d.deep_link}else document.getElementById("m").innerHTML="Sign-in failed ("+((d.error&&d.error.code)||"unknown")+"). <a style=\"color:#fff\" href=\"/auth/google\">Try again</a>"})` +
      `.catch(()=>{document.getElementById("m").textContent="Sign-in failed. Go back and try again."});` +
      `</script>`,
      { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
    );
  }
  const { id, secret } = await shodiGoogleCreds();
  if (!code || !id || !secret) return error(503, "Shodi Google sign-in is being set up", "shodi_google_not_configured");
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code, client_id: id, client_secret: secret,
      redirect_uri: `${url.origin}/auth/google/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return error(502, "Google sign-in failed", "google_token_failed");
  const token = await tokenRes.json();
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${token.access_token}` },
  });
  if (!infoRes.ok) return error(502, "Google sign-in failed", "google_userinfo_failed");
  const info = await infoRes.json();
  if (!info.email || info.email_verified === false) return error(403, "email not verified", "email_unverified");
  const session = crypto.randomUUID() + "." + crypto.randomUUID();
  const deep = `si.ceyo.waneesa://auth/callback?shodi_session=${encodeURIComponent(session)}&email=${encodeURIComponent(info.email)}`;
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Shodi</title>` +
    `<body style="font-family:system-ui;display:grid;place-items:center;min-height:100vh;margin:0;background:#101820;color:#fff;text-align:center">` +
    `<div><h1>Shodi</h1><p>Signed in. Returning to the app…</p>` +
    `<a style="color:#fff" href="${deep}">Open Shodi</a></div>` +
    `<script>location.href=${JSON.stringify(deep)}</script>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } },
  );
}

export default async function handler(req) {
  const url = new URL(req.url);
  const path = (url.searchParams.get("path") || url.pathname).replace(/\/+$/, "");
  if (req.method === "GET" && path.endsWith("/health")) {
    const { list, keySource } = await providers();
    // Booleans only, pool-or-env, never values. ceyoConfigured is the
    // raw ceyo_live chat key; ceyoMasterConfigured is the separate
    // cross master key — both must be true for the full Ceyo link.
    const [masterKey, composio, keenable, murf, future] = await Promise.all([
      ceyoMasterKey(), composioKey(), keenableKey(), murfKey(), futureAgiKeys(),
    ]);
    return json({
      ok: true,
      service: "waneesa-proxy",
      app: "Shodi by Ceyo",
      providers: [...new Set(list.map((p) => p.name))],
      primaryProvider: list[0]?.name || null,
      ceyoConfigured: list.some((p) => p.name === "ceyo"),
      ceyoMasterConfigured: Boolean(masterKey),
      ceyoMintLast,
      coarenaConfigured: list.some((p) => p.name === "coarena"),
      keySource,
      planLimits: { free: FREE_LIMIT, plus: PLUS_LIMIT },
      plusVerification: playCredentials() ? "configured" : "not_configured",
      crossEntitlement: "ceyo_plan_unlocks_plus",
      composioConfigured: Boolean(composio),
      keenableConfigured: Boolean(keenable),
      murfConfigured: Boolean(murf),
      futureAgiConfigured: Boolean(future.key && future.secret),
      agent: ["search", "fetch", "task"],
      ceyoRoutes: ["agent", "entitlement"],
    });
  }
  if (req.method === "GET" && path.endsWith("/connected")) return connectedPage(url);
  if (req.method === "POST" && path.endsWith("/auth/google/native")) return shodiGoogleNative(req);
  if (req.method === "POST" && path.endsWith("/auth/google/session")) return shodiGoogleSession(req);
  if (req.method === "GET" && path.endsWith("/auth/google/callback")) return shodiGoogleCallback(url);
  if (req.method === "GET" && path.endsWith("/auth/google")) return shodiGoogleStart(url);
  // Ceyo master routes authenticate with the user's Ceyo access token
  // itself, so they sit before the anonymous device-id gate below.
  if (path.endsWith("/ceyo/agent") || path.endsWith("/ceyo/entitlement")) {
    if (req.method !== "POST") return error(405, "method not allowed", "method_not_allowed");
    return ceyoMasterForward(req, path.endsWith("/ceyo/agent") ? "agent" : "entitlement");
  }
  const device = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "").trim();
  if (device.length < 8 || device.length > 128) return error(401, "device id required", "device_id_required");
  if (path.includes("/integrations/")) {
    if (req.method === "GET" && path.endsWith("/integrations/catalog")) return integrationsCatalog(url);
    if (req.method === "GET" && path.endsWith("/integrations/accounts")) return integrationsAccounts(req, device);
    if (req.method === "GET" && path.endsWith("/integrations/tools")) return integrationsTools(url, device);
    if (req.method === "POST" && path.endsWith("/integrations/connect")) return integrationsConnect(req, device);
    if (req.method === "POST" && path.endsWith("/integrations/disconnect")) return integrationsDisconnect(req, device);
    if (req.method === "POST" && path.endsWith("/integrations/execute")) return integrationsExecute(req, device);
    return error(404, "not found", "not_found");
  }
  if (req.method !== "POST") return error(405, "method not allowed", "method_not_allowed");
  if (path.endsWith("/plan/verify")) return planVerify(req);
  if (path.endsWith("/search/keenable")) return keenableSearch(req);
  if (path.endsWith("/tts/murf")) return murfTts(req);
  if (path.endsWith("/eval/futureagi")) return futureEval(req);
  if (path.endsWith("/agent/search")) return agentSearch(req, device);
  if (path.endsWith("/agent/fetch")) return agentFetch(req, device);
  if (path.endsWith("/agent/task")) return agentTask(req, device);
  if (path.endsWith("/chat/completions")) return chat(req, device);
  if (path.endsWith("/embeddings")) return embeddings(req, device);
  return error(404, "not found", "not_found");
}
