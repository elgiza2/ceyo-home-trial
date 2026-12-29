/**
 * Egress policy for the two open exfiltration channels in the agent loop:
 * `run_code` (arbitrary code with internet on the cloud computer) and
 * `http_request` (any public host). The same loop reads vault labels,
 * memories, documents, Telegram messages and connected-account data, so a
 * prompt-injected page/email must not be able to read something sensitive
 * and then quietly send it out.
 *
 * Rule: once a sensitive read has completed in this run, egress through
 * run_code / http_request needs the user's approval card first (the card
 * names the host / shows the code start, so the user sees where data would
 * go). Independently of taint, an http_request that itself carries data —
 * query string, custom headers, or a long token-like path — is gated too:
 * a plain public GET stays ungated, a GET that can encode a payload in
 * its URL does not. (A GET body is dropped before fetching, never sent.)
 *
 * Residual, by design: memory/history already in the system prompt is not
 * taint-tracked (it is present on every run; gating all egress always
 * would approval-fatigue the user into blind-approving). The data-carrying
 * http rule and the approval summaries are the mitigation there.
 */

/** Tools whose results contain the user's private data. Completing one
 *  taints the run: later run_code/http_request egress needs approval. */
export const SENSITIVE_READ_TOOLS = new Set([
  "read_vault",
  "list_memories",
  "search_documents",
  "read_file",
  "read_telegram_messages",
  "wallet_overview",
  "find_person",
  "list_connected_accounts",
  "request_integration_action",
  "delegate_to_bot",
]);

/** Browser actions that surface signed-in page content to the model. */
export function isSensitiveRead(name: string, args?: Record<string, unknown> | null): boolean {
  if (SENSITIVE_READ_TOOLS.has(name)) return true;
  if (name === "browser") {
    const action = String(args?.action ?? "");
    return ["read", "look", "navigate", "login", "show_user"].includes(action);
  }
  return false;
}

export type HttpEgressInput = {
  url: string;
  method?: string;
  headers?: Record<string, string> | null;
  body?: unknown;
  /** A sensitive read already completed in this run. */
  tainted?: boolean;
};

/** Why this http_request needs approval before it leaves, or null. */
export function httpEgressReason(input: HttpEgressInput): string | null {
  const method = String(input.method || "GET").trim().toUpperCase();
  if (method !== "GET") return `${method} request to an external site.`;
  // A plain read GET has no payload channel (owner Dec 30: opening
  // ceyo.si itself demanded approval and then failed): no query, no
  // long/data-like path, only benign headers -> runs directly even
  // after a sensitive read. Data-carrying shapes still gate below.
  try {
    const u = new URL(input.url);
    const benign = new Set(["accept", "accept-language", "user-agent", "content-type"]);
    const plain = !u.search && u.pathname.length <= 120
      && !u.pathname.split("/").some((seg) => seg.length >= 40 && /^[A-Za-z0-9+_=-]+$/.test(seg))
      && Object.keys(input.headers ?? {}).every((h) => benign.has(h.trim().toLowerCase()));
    if (plain) return null;
  } catch { /* fall through to the taint rule */ }
  if (input.tainted) {
    return "This request goes to an external site after private data (vault, memory, documents, messages or a signed-in page) was read in this task, so it could carry that data out.";
  }
  let url: URL;
  try { url = new URL(input.url); } catch { return "This request goes to an external site."; }
  const headerNames = Object.keys(input.headers ?? {}).filter((h) => h.trim());
  if (headerNames.length) return "This GET request carries custom headers to an external site.";
  // A GET body is not gated: executeHttpRequest drops it before fetching,
  // so it never egresses — gating it would only train blind approval.
  if (url.search && url.search.length > 1) return "This GET request carries data in its URL query string to an external site.";
  // A long opaque path segment is a payload channel (…/aGVsbG8td29ybGQ…).
  const segments = url.pathname.split("/").filter(Boolean);
  if (url.pathname.length > 120 || segments.some((s) => s.length >= 40 && /^[A-Za-z0-9+_=-]+$/.test(s))) {
    return "This GET request carries a long data-like path to an external site.";
  }
  return null;
}

/** Why this run_code needs approval before it runs, or null. Code runs
 *  with open internet, and obfuscation makes network-pattern matching
 *  unreliable, so after a sensitive read ANY code is gated — the card
 *  shows the code start so the user can see what would run. */
export function codeEgressReason(input: { tainted?: boolean }): string | null {
  return input.tainted
    ? "This code runs on the cloud computer with internet access after private data (vault, memory, documents, messages or a signed-in page) was read in this task, so it could send that data out."
    : null;
}

/**
 * Approval-card summary for an http_request: method, host, path, query
 * parameter NAMES and header NAMES — enough for the user to spot an
 * exfiltration shape without printing values (which may be credentials)
 * into the card, the stored summary or the chat receipt.
 */
export function httpApprovalSummary(input: HttpEgressInput & { host?: string }): string {
  const method = String(input.method || "GET").toUpperCase();
  let host = input.host ?? "";
  let path = "";
  let queryKeys: string[] = [];
  try {
    const url = new URL(input.url);
    if (!host) host = url.hostname.toLowerCase().replace(/^www\./, "");
    path = url.pathname.length > 80 ? `${url.pathname.slice(0, 80)}…` : url.pathname;
    queryKeys = [...new Set([...url.searchParams.keys()])].slice(0, 8);
  } catch { /* host alone still identifies the destination */ }
  const headerNames = Object.keys(input.headers ?? {}).slice(0, 8);
  const bodyText = input.body === undefined || input.body === null
    ? ""
    : (typeof input.body === "string" ? input.body : JSON.stringify(input.body) ?? "");
  // Body shape only: top-level keys when it is a JSON object, never values.
  let bodyKeys: string[] = [];
  if (bodyText) {
    try {
      const parsed = typeof input.body === "string" ? JSON.parse(bodyText) : input.body;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) bodyKeys = Object.keys(parsed).slice(0, 8);
    } catch { /* plain-text body: length alone */ }
  }
  const parts = [`${method} ${host || "unknown site"}${path}`];
  if (queryKeys.length) parts.push(`query: ${queryKeys.join(", ")}`);
  if (headerNames.length) parts.push(`headers: ${headerNames.join(", ")}`);
  if (bodyText) parts.push(`body: ${bodyText.length} chars${bodyKeys.length ? ` (keys: ${bodyKeys.join(", ")})` : ""}`);
  return parts.join(" · ");
}

/** Approval-card summary for gated run_code: language + code start. The
 *  full code stays in the stored payload, executed exactly as approved. */
export function codeApprovalSummary(input: { code: string; language?: string }): string {
  const first = input.code.replace(/\s+/g, " ").trim().slice(0, 160);
  return `Run ${input.language || "python"} code on the cloud computer (${input.code.length} chars): ${first}${input.code.length > 160 ? "…" : ""}`;
}

export type EgressGate = {
  kind: "code" | "http";
  host: string;
  summary: string;
  payload: Record<string, unknown>;
  /** Undefined = gateSiteAction's per-kind+host default; null = ask every time. */
  alwaysKey?: string | null;
};

/**
 * The approval gate for one tool call, or null when it may run directly.
 * The agent loop calls this before executing run_code/http_request with
 * the run's taint state; extraTools re-checks http_request on its own so
 * non-loop callers keep the data-carrying-GET rule. Calls the tool itself
 * would reject (empty/oversized code, unparseable URL) are not gated —
 * they never egress, and a card for them would only train blind approval.
 */
export function egressGateFor(
  name: string,
  args: Record<string, unknown> | null | undefined,
  input: { tainted?: boolean; conversationId?: string },
): EgressGate | null {
  const a = args ?? {};
  if (name === "run_code") {
    const code = String(a.code ?? "");
    if (!code.trim() || code.length > 50_000) return null;
    const reason = codeEgressReason({ tainted: input.tainted });
    if (!reason) return null;
    const language = typeof a.language === "string" ? a.language : undefined;
    return {
      kind: "code",
      host: "cloud computer",
      summary: `${codeApprovalSummary({ code, language })} — ${reason}`,
      payload: { code, language, conversationId: input.conversationId },
      // Taint is per-run; a standing grant would silently un-gate every
      // later run that reads private data first.
      alwaysKey: null,
    };
  }
  if (name === "http_request") {
    const url = String(a.url ?? "");
    let host: string;
    try { host = new URL(url).hostname.toLowerCase().replace(/^www\./, ""); } catch { return null; }
    if (!host) return null;
    const method = typeof a.method === "string" ? a.method : undefined;
    const headers = a.headers && typeof a.headers === "object" && !Array.isArray(a.headers)
      ? a.headers as Record<string, string> : undefined;
    const reason = httpEgressReason({ url, method, headers, body: a.body, tainted: input.tainted });
    if (!reason) return null;
    return {
      kind: "http",
      host,
      summary: `${httpApprovalSummary({ url, method, headers, body: a.body, host })} — ${reason}`,
      payload: { url, method: method ?? "GET", headers, body: a.body },
    };
  }
  return null;
}
