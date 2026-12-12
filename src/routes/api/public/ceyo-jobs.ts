import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ceyo-jobs")({ server: { handlers: { POST: async ({ request }) => {
  const { schedulerSecret } = await import("@/lib/ceyo/runtimeCredentials.server");
  const secret = await schedulerSecret().catch(() => null);
  const { safeSecretEqual, logSecurityEvent } = await import("@/lib/securityLog");
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer /, "");
  if (!secret || !safeSecretEqual(given, secret)) { logSecurityEvent("auth_failed", { route: "ceyo-jobs" }); return new Response("Unauthorized", { status: 401 }); }
  const body = (await request.json().catch(() => null)) as { jobId?: string } | null;
  const { runJob } = await import("@/lib/ceyo/backgroundJobs.server");
  try {
    return Response.json({ status: await runJob(String(body?.jobId || ""), new URL(request.url).origin) });
  } catch (e) {
    console.error(e); return Response.json({ error: "Job failed" }, { status: 500 });
  }
} } } });
