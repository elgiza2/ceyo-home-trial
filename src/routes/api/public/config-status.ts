/**
 * @doc Deployment readiness check.
 *
 * Reports only whether each required server setting is present (true/false),
 * never its value, so an operator can see why a hosted copy is not working.
 */
import { createFileRoute } from "@tanstack/react-router";
import { configStatus } from "@/lib/configStatus";

export const Route = createFileRoute("/api/public/config-status")({
  server: {
    handlers: {
      GET: async () =>
        new Response(JSON.stringify(configStatus(process.env)), {
          headers: { "content-type": "application/json", "cache-control": "no-store" },
        }),
    },
  },
});
