import { supabase } from "@/integrations/supabase/client";
import { withTimeout } from "@/lib/chat/chatStability";

/**
 * Checks if the just-signed-in user needs to complete an MFA challenge.
 * Returns the path to redirect to if MFA is required, otherwise null.
 */
export async function getMfaRedirect(intendedRedirect?: string): Promise<string | null> {
  try {
    const { data, error } = await withTimeout(supabase.auth.mfa.getAuthenticatorAssuranceLevel(), 10_000, "MFA check timed out");
    if (error) return null;
    // Anything short of aal2 (aal1, or a missing assurance claim) must
    // challenge — matching the server gate, which rejects non-aal2 tokens.
    if (data?.nextLevel === "aal2" && data.currentLevel !== "aal2") {
      const r = intendedRedirect ? `?redirect=${encodeURIComponent(intendedRedirect)}` : "";
      return `/auth/mfa${r}`;
    }
    return null;
  } catch {
    return null;
  }
}
