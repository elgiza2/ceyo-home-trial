import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
const noStore = { "Cache-Control": "no-store" };
async function get(request: Request) {
  try {
    const { pollControlCommands } = await import("@/lib/ceyo/control.server");
    return Response.json(await pollControlCommands(request), { headers: noStore });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Unauthorized" }, { status: 401, headers: noStore });
  }
}
async function post(request: Request) {
  const body = await request.json().catch(() => null) as any;
  try {
    const c = await import("@/lib/ceyo/control.server");
    if (body?.action === "unlink") return Response.json(await c.unlinkControlDevice(request), { headers: noStore });
    const p = z.object({ command_id: z.string().uuid(), ok: z.boolean(), result: z.unknown().optional(), error: z.string().max(500).optional() }).safeParse(body);
    if (!p.success) return Response.json({ error: "Invalid result" }, { status: 400, headers: noStore });
    return Response.json(await c.postControlResult(request, p.data), { headers: noStore });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Failed" }, { status: 400, headers: noStore });
  }
}
export const Route = createFileRoute("/api/control/commands")({ server: { handlers: { GET: ({ request }) => get(request), POST: ({ request }) => post(request) } } });
