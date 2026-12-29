/** Public: counts a visit to a marketer landing page. Accepts only known marketer codes. */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ref-visit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { guardPublicRequest } = await import("@/lib/api/apiGuard");
        const limit = guardPublicRequest(request, "ref-visit", 30, 60 * 60 * 1000);
        if (!limit.ok) return Response.json({ ok: false }, { status: 429 });
        const { cleanRefCode } = await import("@/lib/referrals/rules");
        const body = await request.json().catch(() => null);
        const code = cleanRefCode(body?.code);
        if (!code) return Response.json({ ok: false }, { status: 400 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const db = supabaseAdmin as any;
        const { data: m } = await db.from("referral_marketers").select("code,owner_id").eq("code", code).maybeSingle();
        if (!m) return Response.json({ ok: false }, { status: 404 });
        await db.from("referral_events").insert({ code, event: "visit" });
        // Invite page shows who invited them: first name only, never
        // email/username/code. Marketer rows (no owner) stay generic.
        let inviterName: string | null = null;
        if (m.owner_id) {
          const { data: profile } = await db.from("profiles").select("display_name").eq("id", m.owner_id).maybeSingle();
          const first = typeof profile?.display_name === "string" ? profile.display_name.trim().split(/\s+/)[0] : "";
          if (first) inviterName = first.slice(0, 40);
        }
        return Response.json({ ok: true, inviterName });
      },
    },
  },
});
