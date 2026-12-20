import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
const noStore = { "Cache-Control": "no-store" };
const ipOf = (r: Request) => r.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
async function handle(request: Request) {
  const body = await request.json().catch(() => null) as any;
  try {
    const c = await import("@/lib/ceyo/control.server");
    if (body?.action === "start") {
      const p = z.object({ device_name: z.string().max(80).optional() }).safeParse(body);
      if (!p.success) return Response.json({ error: "Invalid link request" }, { status: 400, headers: noStore });
      return Response.json(await c.startPairing({ deviceName: p.data.device_name }, ipOf(request)), { headers: noStore });
    }
    if (body?.action === "claim") {
      const p = z.object({ code: z.string().min(6).max(12), secret: z.string().min(32).max(128) }).safeParse(body);
      if (!p.success) return Response.json({ error: "Invalid link request" }, { status: 400, headers: noStore });
      return Response.json(await c.claimPairing(p.data, ipOf(request)), { headers: noStore });
    }
    return Response.json({ error: "Invalid link request" }, { status: 400, headers: noStore });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Link failed" }, { status: 400, headers: noStore });
  }
}
export const Route = createFileRoute("/api/control/pair")({ server: { handlers: { POST: ({ request }) => handle(request) } } });
