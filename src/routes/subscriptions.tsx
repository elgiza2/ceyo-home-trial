import { createFileRoute } from "@tanstack/react-router";
// /subscriptions was linked from terms/llms but 404'd; pricing is canonical.
export const Route = createFileRoute("/subscriptions")({
  server: { handlers: { GET: async ({ request }) => {
    const url = new URL(request.url);
    return Response.redirect(`${url.origin}/pricing${url.search}`, 301);
  } } },
});
