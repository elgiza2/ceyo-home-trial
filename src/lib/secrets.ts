/**
 * Secret redaction for chat messages (S1).
 *
 * Pure TypeScript with no DOM or server dependencies, so it can be imported
 * from both the browser client and server-only code. It is a safety net, not
 * a guarantee: a bare password with no surrounding label cannot be detected.
 * Anything it flags is replaced with [redacted] BEFORE the message is saved,
 * so secrets never reach Supabase, the model, or Sentry replays.
 */

export type RedactionKind =
  | "api-key"
  | "private-key"
  | "bot-token"
  | "card-number"
  | "password"
  | "otp-code";

export interface RedactionResult {
  text: string;
  redacted: boolean;
  kinds: RedactionKind[];
}

/** Luhn check: a 13–19 digit run is only treated as a card number if it passes. */
function luhnOk(digits: string): boolean {
  let sum = 0;
  let doubleIt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (doubleIt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    doubleIt = !doubleIt;
  }
  return digits.length >= 13 && sum % 10 === 0;
}

const CARD_RE = /\b(?:\d[ -]?){13,19}\b/g;
const PRIVATE_KEY_RE = /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/g;
const API_KEY_RE = /\b(?:sk-(?:proj|ant|live)-[A-Za-z0-9_-]{16,}|sk-[A-Za-z0-9_-]{20,}|(?:sk|rk)_live_[A-Za-z0-9]{16,}|ceyo_live_[A-Za-z0-9]{16,}|gsk_[A-Za-z0-9]{20,}|csk-[A-Za-z0-9_-]{16,}|sk-or-[A-Za-z0-9_-]{16,}|nvapi-[A-Za-z0-9_-]{16,}|hf_[A-Za-z0-9]{20,}|xai-[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{16,}|glpat-[A-Za-z0-9_-]{16,}|sbp_[A-Za-z0-9]{16,}|xox[baprs]-[A-Za-z0-9-]{10,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sb_(?:secret|publishable)_[A-Za-z0-9_-]{16,}|AKIA[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{30,}|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,})\b/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi;
const BOT_TOKEN_RE = /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g;
// Keyword-anchored values only: a bare word can never be identified as a secret.
const PASSWORD_RE =
  /(password|passwd|pwd|passcode|api[_-]?key|secret|client[_-]?secret|access[_-]?token|auth[_-]?token|كلمة السر|كلمه السر|الباسورد|باسورد)(\s*(?:is|هي|هو|:|=)\s*)(["']?)([^\s"'\n]{4,200})\3/gi;
const TOKEN_RE = /(token|authorization|cookie)(\s*(?:=|:)\s*)([^\s"'\n]{4,200})/gi;
const OTP_RE =
  /(otp|one-time (?:code|password)|verification code|2fa code|authenticator code|login code)(\D{0,30}?)(\d{4,8})/gi;

/** Scan `text` and replace any detected secret with [redacted]. */
export function redactSecrets(text: string): RedactionResult {
  if (!text) return { text, redacted: false, kinds: [] };
  const kinds = new Set<RedactionKind>();
  let out = text;

  out = out.replace(PRIVATE_KEY_RE, () => {
    kinds.add("private-key");
    return "[redacted private key]";
  });
  out = out.replace(BEARER_RE, () => {
    kinds.add("api-key");
    return "Bearer [redacted]";
  });
  out = out.replace(API_KEY_RE, () => {
    kinds.add("api-key");
    return "[redacted]";
  });
  out = out.replace(BOT_TOKEN_RE, () => {
    kinds.add("bot-token");
    return "[redacted]";
  });
  out = out.replace(CARD_RE, (match) => {
    const digits = match.replace(/[ -]/g, "");
    if (!luhnOk(digits)) return match;
    kinds.add("card-number");
    return "[redacted card number]";
  });
  out = out.replace(PASSWORD_RE, (_m, label: string, sep: string, _q: string, _v: string) => {
    kinds.add("password");
    return `${label}${sep}[redacted]`;
  });
  out = out.replace(TOKEN_RE, (_m, label: string, sep: string) => {
    kinds.add("password");
    return `${label}${sep}[redacted]`;
  });
  out = out.replace(OTP_RE, (_m, label: string, between: string) => {
    kinds.add("otp-code");
    return `${label}${between}[redacted]`;
  });

  return { text: out, redacted: kinds.size > 0, kinds: [...kinds] };
}

const SENSITIVE_KEY = /(authorization|cookie|password|passwd|passcode|secret|token|api[_-]?key|credential|private[_-]?key|otp|verification[_-]?code)/i;

/**
 * Deep-redact a JSON-like value before persistence (tool transcripts,
 * checkpoints, message metadata). Strings pass through redactSecrets and
 * are capped; values under sensitive keys are removed outright regardless
 * of shape. This is a persistence boundary, not a display formatter.
 */
export function redactSecretsDeep<T>(value: T, maxString = 8_000): T {
  const seen = new WeakSet<object>();
  const walk = (input: unknown, key = ""): unknown => {
    if (SENSITIVE_KEY.test(key)) return "[redacted]";
    if (typeof input === "string") {
      const clean = redactSecrets(input).text;
      return clean.length > maxString ? `${clean.slice(0, maxString)}…[truncated]` : clean;
    }
    if (!input || typeof input !== "object") return input;
    if (seen.has(input)) return "[circular]";
    seen.add(input);
    if (Array.isArray(input)) return input.map((item) => walk(item));
    return Object.fromEntries(
      Object.entries(input as Record<string, unknown>).map(([k, v]) => [k, walk(v, k)]),
    );
  };
  return walk(value) as T;
}

/** True when the text looks like it contains a secret (use for warnings). */
export function containsSecret(text: string): boolean {
  return redactSecrets(text).redacted;
}
