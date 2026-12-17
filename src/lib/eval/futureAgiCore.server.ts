// FutureAGI eval / observability (server only). Key pool: provider
// "futureagi" in provider_api_keys, else FI_API_KEY env (alias
// FUTUREAGI_API_KEY). Secret: FI_SECRET_KEY env when the workspace
// requires it. Fail-soft: every helper returns null / false when no key
// is configured or FutureAGI errors, so it never blocks a user reply.
// Docs: https://docs.futureagi.com
import { providerKey } from "@/lib/keys/providerKey.server";

const BASE_URL = (process.env.FI_BASE_URL || "https://api.futureagi.com").replace(/\/$/, "");

async function futureAgiHeaders(): Promise<Record<string, string> | null> {
  const key = (await providerKey("futureagi")) || process.env.FUTUREAGI_API_KEY || "";
  if (!key) return null;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-Api-Key": key,
  };
  const secret = process.env.FI_SECRET_KEY || process.env.FUTUREAGI_SECRET_KEY || "";
  if (secret) headers["X-Secret-Key"] = secret;
  return headers;
}

export async function futureAgiConfigured(): Promise<boolean> {
  return Boolean(await futureAgiHeaders());
}

/** Usage overview, used as a cheap credential / health check. */
export async function futureAgiUsageOverview(): Promise<unknown | null> {
  const headers = await futureAgiHeaders();
  if (!headers) return null;
  try {
    const res = await fetch(BASE_URL + "/usage/v2/usage-overview/", {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return await res.json().catch(() => null);
  } catch {
    return null;
  }
}

/**
 * Record one LLM interaction for evaluation / tracing. Sends an
 * OpenTelemetry-shaped span payload to the FutureAGI tracer endpoint;
 * returns false instead of throwing when unconfigured or rejected.
 */
export async function futureAgiRecordTrace(input: {
  name: string;
  input?: string;
  output?: string;
  model?: string;
  metadata?: Record<string, string | number | boolean>;
}): Promise<boolean> {
  const headers = await futureAgiHeaders();
  if (!headers || !input.name) return false;
  const nowNs = String(Date.now()) + "000000";
  const attrs: Array<{ key: string; value: { stringValue: string } }> = [
    { key: "fi.span.kind", value: { stringValue: "LLM" } },
  ];
  if (input.input) attrs.push({ key: "input.value", value: { stringValue: input.input.slice(0, 8000) } });
  if (input.output) attrs.push({ key: "output.value", value: { stringValue: input.output.slice(0, 8000) } });
  if (input.model) attrs.push({ key: "llm.model_name", value: { stringValue: input.model } });
  for (const [k, v] of Object.entries(input.metadata || {})) {
    attrs.push({ key: k, value: { stringValue: String(v).slice(0, 500) } });
  }
  const payload = {
    resourceSpans: [
      {
        resource: {
          attributes: [
            { key: "service.name", value: { stringValue: process.env.FI_PROJECT_NAME || "cosmic-momentum-compass" } },
          ],
        },
        scopeSpans: [
          {
            scope: { name: "cosmic.futureagi" },
            spans: [
              {
                name: input.name.slice(0, 200),
                kind: 1,
                startTimeUnixNano: nowNs,
                endTimeUnixNano: nowNs,
                attributes: attrs,
                status: { code: 1 },
              },
            ],
          },
        ],
      },
    ],
  };
  try {
    const res = await fetch(BASE_URL + "/tracer/v1/traces", {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
