import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { cleanRefCode } from "./rules";
import { hasVerifiedMfaFactor } from "@/lib/api/mfaGate";

/** Links the signed-in account to the marketer page it came from (once; the database ignores later changes). */
export const attributeReferral = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { code: string }) => ({ code: cleanRefCode(d?.code) }))
  .handler(async ({ data, context }) => {
    const userId = (context as { userId?: string } | undefined)?.userId;
    if (!data.code || !userId) return { ok: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    // MFA gate: requireSupabaseAuth (generated, not editable) verifies the
    // token but not its assurance level. An aal1 token on an account with a
    // verified factor must not act here either; fail closed.
    const aal = (context as { claims?: { aal?: string } } | undefined)?.claims?.aal;
    if (aal !== "aal2") {
      const { data: identity, error: identityError } =
        await db.auth.admin.getUserById(userId);
      if (identityError || hasVerifiedMfaFactor(identity?.user)) return { ok: false };
    }
    const { data: profile } = await db.from("profiles").select("referred_by").eq("id", userId).maybeSingle();
    const { data: owner } = await db.from("referral_marketers").select("owner_id").eq("code", data.code).maybeSingle();
    if (owner?.owner_id === userId) return { ok: true }; // own link: never self-referral
    if (!profile || profile.referred_by) return { ok: !!profile?.referred_by };
    await db.from("profiles").update({ referred_by: data.code }).eq("id", userId).is("referred_by", null);
    return { ok: true };
  });
