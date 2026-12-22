/** Signed media link: re-reads the AgentSky run and streams the image/video bytes. */
import { createFileRoute } from "@tanstack/react-router";
import { extractMedia, readRun, verifyMediaLink } from "@/lib/agentsky/media.server";

export const Route = createFileRoute("/api/public/media/$runId/$index")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const index = Number(params.index);
        if (!Number.isSafeInteger(index) || index < 0) return new Response("Not found", { status: 404 });
        const s = new URL(request.url).searchParams.get("s") || "";
        if (!verifyMediaLink(params.runId, index, s)) return new Response("Forbidden", { status: 403 });
        const run = await readRun(params.runId).catch(() => null);
        const item = run ? extractMedia(run)[index] : null;
        if (!item) return new Response("Not found", { status: 404 });
        const SAFE_MIME = /^(image\/(png|jpeg|gif|webp|avif)|video\/(mp4|webm|quicktime)|audio\/(mpeg|mp4|ogg|wav))$/;
        const cache = { "Cache-Control": "private, max-age=3000", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "sandbox" };
        if (item.kind === "b64") {
          const bytes = Buffer.from(item.value, "base64");
          const mime = SAFE_MIME.test(item.mime) ? item.mime : "application/octet-stream";
          return new Response(bytes, { headers: { "Content-Type": mime, ...cache } });
        }
        let upstreamUrl: URL;
        try { upstreamUrl = new URL(item.value); } catch { return new Response("Not found", { status: 404 }); }
        if (upstreamUrl.protocol !== "https:") return new Response("Not found", { status: 404 });
        const range = request.headers.get("range");
        const { safeFetch } = await import("@/lib/search/ssrfGuard");
        const { response: upstream } = await safeFetch(upstreamUrl.toString(), range ? { headers: { range } } : {});
        const h = new Headers(cache);
        const ct = upstream.headers.get("content-type")?.split(";")[0].trim() || "";
        h.set("Content-Type", SAFE_MIME.test(ct) ? ct : "application/octet-stream");
        for (const k of ["content-length", "content-range", "accept-ranges"]) {
          const v = upstream.headers.get(k);
          if (v) h.set(k, v);
        }
        return new Response(upstream.body, { status: upstream.status, headers: h });
      },
    },
  },
});
