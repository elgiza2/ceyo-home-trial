import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
const noStore = { "Cache-Control": "no-store" };
async function handle(request: Request) {
  const p = z.object({ code: z.string().min(6).max(12) }).safeParse(await request.json().catch(() => null));
  if (!p.success) return Response.json({ error: "Invalid link code" }, { status: 400, headers: noStore });
  try {
    const { authenticate } = await import("@/lib/ceyo/auth.server");
    const auth = await authenticate(request);
    const { approvePairing } = await import("@/lib/ceyo/control.server");
    return Response.json(await approvePairing(auth.userId, p.data.code), { headers: noStore });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Link failed";
    return Response.json({ error: msg }, { status: msg === "Please sign in" ? 401 : 400, headers: noStore });
  }
}
export const Route = createFileRoute("/api/control/approve")({ server: { handlers: { POST: ({ request }) => handle(request) } } });
