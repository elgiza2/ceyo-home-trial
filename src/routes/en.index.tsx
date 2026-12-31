import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/en/")({
  server: { handlers: { GET: async ({ request }) => { const url = new URL(request.url); return Response.redirect(`https://ceyo.si/${url.search}`, 301); } } },
});
