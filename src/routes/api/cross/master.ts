import { createFileRoute } from "@tanstack/react-router";

const noStore = { "Cache-Control": "no-store" };

/**
 * POST /api/cross/master — Master API for the Shodi server only.
 * Headers: `x-ceyo-master-key` (server-to-server, env/pool only) and,
 * for user actions, `x-ceyo-user-token` (the user's Ceyo access token).
 * Body: { action: "health" | "entitlement" | "agent", ... }
 * Contract: docs/cross-shodi-master-api.md — no secret values anywhere.
 */
async function handle(request: Request) {
  const { MasterError, verifyMasterKey, authenticateMasterUser, masterEntitlement, runMasterAgent, provisionInternalApiKey } =
    await import("@/lib/cross/masterApi.server");
  try {
    await verifyMasterKey(request);
    const { parseMasterRequest } = await import("@/lib/cross/masterApi");
    const body = request.method === "GET" ? { action: "health" } : await request.json().catch(() => null);
    const parsed = parseMasterRequest(body);
    if (!parsed) {
      return Response.json({ error: "Invalid master request", code: "invalid_request" }, { status: 400, headers: noStore });
    }
    if (parsed.action === "health") {
      return Response.json({
        ok: true, service: "ceyo-master-api", version: 1,
        capabilities: ["entitlement", "agent", "internal_api_key"],
      }, { headers: noStore });
    }
    // Internal key minting is master-key only (no user token): the raw
    // key goes server-to-server to Shodi's own Supabase pool and is
    // never returned to an app or user. See provisionInternalApiKey.
    if (parsed.action === "internal_api_key") {
      return Response.json(await provisionInternalApiKey(), { headers: noStore });
    }
    const { db, userId } = await authenticateMasterUser(request);
    if (parsed.action === "entitlement") {
      return Response.json(await masterEntitlement(userId), { headers: noStore });
    }
    const origin = new URL(request.url).origin;
    return Response.json(await runMasterAgent(db, userId, parsed, origin), { headers: noStore });
  } catch (error) {
    if (error instanceof MasterError) {
      return Response.json({ error: error.message, code: error.code }, { status: error.status, headers: noStore });
    }
    console.error("[cross/master] failed", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: "Master API unavailable", code: "unavailable" }, { status: 503, headers: noStore });
  }
}

export const Route = createFileRoute("/api/cross/master")({
  server: { handlers: { GET: async ({ request }) => handle(request), POST: async ({ request }) => handle(request) } },
});
