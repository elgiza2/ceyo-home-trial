import { createFileRoute } from "@tanstack/react-router";

/**
 * The contest is closed (owner decision: focus on launch). Fail closed:
 * no sign-in check, no participant/referral writes, no points or prizes —
 * every method answers 410 Gone so stale clients stop retrying and no
 * unfunded prize promise can be revived through this endpoint.
 */
const noStore = { "Cache-Control": "no-store" };
function handle() {
  return Response.json(
    { error: "This contest is closed. No contest is currently running and no prizes are being offered.", code: "contest_closed" },
    { status: 410, headers: noStore },
  );
}
export const Route = createFileRoute("/api/contest/state")({
  server: { handlers: { GET: () => handle(), POST: () => handle() } },
});
