import { createFileRoute } from "@tanstack/react-router";
const noStore = { "Cache-Control": "no-store" };
async function handle(request: Request) {
  const { authenticate } = await import("@/lib/ceyo/auth.server");
  const auth = await authenticate(request).catch(() => null);
  if (!auth) return Response.json({ error: "Please sign in to Ceyo first", code: "sign_in" }, { status: 401, headers: noStore });
  const c = await import("@/lib/ceyo/contest.server");
  try {
    if (request.method === "POST") {
      const body = await request.json().catch(() => null) as any;
      if (body?.action === "link_telegram") {
        const token = process.env.TELEGRAM_CONTEST_BOT_TOKEN || "";
        if (!token) return Response.json({ error: "Contest bot not configured yet" }, { status: 503, headers: noStore });
        const tg = await c.validateInitData(String(body.initData || ""), token);
        if (!tg) return Response.json({ error: "Telegram verification failed" }, { status: 400, headers: noStore });
        await c.ensureParticipant(auth.userId, tg);
      } else if (body?.action === "claim_ref") {
        await c.claimReferral(auth.userId, String(body.ref || ""));
      } else {
        return Response.json({ error: "Invalid request" }, { status: 400, headers: noStore });
      }
    }
    return Response.json(await c.contestState(auth.userId), { headers: noStore });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Contest unavailable" }, { status: 400, headers: noStore });
  }
}
export const Route = createFileRoute("/api/contest/state")({
  server: { handlers: { GET: ({ request }) => handle(request), POST: ({ request }) => handle(request) } },
});
