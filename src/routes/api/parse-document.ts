import { createFileRoute } from "@tanstack/react-router";

/** Authenticated document parse fallback (Reducto): PDF/DOCX/XLSX/PPTX -> markdown text.
 * The key stays server-side (pool "reducto" / REDUCTO_API_KEY secret). */
export const Route = createFileRoute("/api/parse-document")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const { authenticate } = await import("@/lib/ceyo/auth.server");
          await authenticate(request);
          const form = await request.formData();
          const file = form.get("file");
          if (!(file instanceof File)) return Response.json({ error: "file required" }, { status: 400 });
          if (file.size > 20_000_000) return Response.json({ error: "maximum document size is 20 MB" }, { status: 413 });
          const { isReductoDocument, reductoParse } = await import("@/lib/ceyo/reductoParse.server");
          if (!isReductoDocument(file.name)) return Response.json({ error: "unsupported document type" }, { status: 415 });
          const parsed = await reductoParse({ file, name: file.name });
          if (!parsed) return Response.json({ error: "document parsing unavailable" }, { status: 502 });
          return Response.json({ name: file.name, mime: "text/markdown", content: parsed.content, pages: parsed.pages });
        } catch (e) {
          const message = e instanceof Error ? e.message : "parse failed";
          return Response.json({ error: message }, { status: /sign in/i.test(message) ? 401 : 500 });
        }
      },
    },
  },
});
