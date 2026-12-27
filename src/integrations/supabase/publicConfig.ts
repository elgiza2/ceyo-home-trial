/** Public Ceyo Supabase project — pinned.
 * Dec 27 live blocker: the cosmic-momentum-compass Vercel project had
 * VITE_SUPABASE_URL pointing at a deleted/wrong project
 * (hycxzqimczdtxzmdgtdg, DNS NXDOMAIN), so Google OAuth redirected to a
 * dead host and email login failed. Env vars must never silently move
 * auth to another project: browser auth always uses this project and
 * its publishable (public) key, which already ship in the bundle. */
export const CEYO_SUPABASE_URL = "https://kcrssdgsefhpzoidlhhm.supabase.co";
export const CEYO_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qoVkpETZyG-dHOq_XYnFPw_vrxR_aJC";
