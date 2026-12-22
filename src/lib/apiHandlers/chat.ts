/** @doc Serverless chat and deep-research endpoints consolidated for Vercel Hobby. */
import { streamChatProxy, type ChatProxyPayload } from "../chat/proxyCore";
import { streamDeepResearch } from "../research/deepResearchCore";
import { guardApiRequest, guardResponse } from "../api/apiGuard";
import { apiHeaders } from "../api/authenticateRequest";

export const config = { runtime: "nodejs", maxDuration: 300 };

export default async function handler(req: Request): Promise<Response> {
  const headers = apiHeaders(req);
  const url = new URL(req.url);
  const isDeepResearch =
    url.pathname.endsWith("/deep-research") || url.searchParams.get("route") === "deep-research";

  if (req.method === "OPTIONS") {
    return new Response(isDeepResearch ? null : "ok", {
      status: isDeepResearch ? 204 : 200,
      headers,
    });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  if (isDeepResearch) {
    const guard = await guardApiRequest(req, "deep-research");
    if (!guard.ok) return guardResponse(guard, headers);
    const payload = await req.json().catch(() => null);
    // Daily allowance applies here too: an exhausted account must not burn
    // the provider pool through a side endpoint.
    try {
      const { chargeUsage, recordDailyTokens } = await import("@/lib/ceyo/usage.server");
      await chargeUsage(guard.userId!, `deep-research:${crypto.randomUUID()}`);
      await recordDailyTokens(guard.userId!, 20000).catch(() => {});
    } catch (e) {
      return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Usage unavailable" }), { status: 402, headers });
    }
    return streamDeepResearch(payload ?? {}, req);
  }

  // Without this guard the proxy is an open relay: anyone could burn provider
  // credit by POSTing here with no session.
  const guard = await guardApiRequest(req, "chat");
  if (!guard.ok) return guardResponse(guard, headers);

  const payload = (await req.json().catch(() => null)) as ChatProxyPayload | null;
  try {
    const { chargeUsage, recordDailyTokens } = await import("@/lib/ceyo/usage.server");
    await chargeUsage(guard.userId!, `chat-proxy:${crypto.randomUUID()}`);
    const inputChars = JSON.stringify(payload?.messages ?? []).length;
    const estimate = Math.ceil(inputChars / 4) + Math.min(Math.max(Number(payload?.maxTokens) || 2048, 0), 8192);
    await recordDailyTokens(guard.userId!, estimate).catch(() => {});
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Usage unavailable" }), { status: 402, headers });
  }
  return streamChatProxy(payload ?? {}, headers as unknown as Record<string, string>);
}
