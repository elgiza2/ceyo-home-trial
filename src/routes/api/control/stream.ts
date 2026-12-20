import { createFileRoute } from "@tanstack/react-router";
async function get(request: Request) {
  try {
    const { streamControlCommands } = await import("@/lib/ceyo/control.server");
    return await streamControlCommands(request);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }
}
export const Route = createFileRoute("/api/control/stream")({ server: { handlers: { GET: ({ request }) => get(request) } } });
