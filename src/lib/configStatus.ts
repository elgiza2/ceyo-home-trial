export const REQUIRED_SERVER_SETTINGS = [
  "SUPABASE_URL",
  "SUPABASE_PUBLISHABLE_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
  "TELEGRAM_ADMIN_IDS",
] as const;

// Lovable reserves SUPABASE_* secret names; CEYO_* aliases count as present.
const SETTING_ALIASES: Partial<Record<(typeof REQUIRED_SERVER_SETTINGS)[number], string>> = {
  SUPABASE_URL: "CEYO_SUPABASE_URL",
  SUPABASE_SERVICE_ROLE_KEY: "CEYO_SERVICE_ROLE_KEY",
};

/** Reports presence only, never a setting's value. */
export function configStatus(env: Record<string, string | undefined>) {
  const settings = Object.fromEntries(
    REQUIRED_SERVER_SETTINGS.map((name) => [
      name,
      Boolean(env[name]?.trim() || (SETTING_ALIASES[name] && env[SETTING_ALIASES[name]]?.trim())),
    ]),
  ) as Record<(typeof REQUIRED_SERVER_SETTINGS)[number], boolean>;
  return { ready: Object.values(settings).every(Boolean), settings };
}
