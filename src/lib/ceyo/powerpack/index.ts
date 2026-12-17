/** Powerpack: the six Grok-Bot-style features, isolated behind flags.
 *  Resources reused ($0): E2B computer, Hostinger SMTP + Cloudflare routing email,
 *  Expo/EAS app builds, existing Supabase projects, LiveKit meetings, Composio
 *  calendar, Nimble search inside computer tasks, Svix webhooks for email/meeting
 *  events, Customer.io for bot-email digests, Helpnest for support, Mongo/Voyage
 *  semantic search over meeting notes and project files. */
export * from "./computer";
export * from "./botEmail";
export * from "./appBuilder";
export * from "./projectBackend";
export * from "./meetings";
export * from "./byok";
export const POWERPACK_FLAGS = {
  computer: "CEYO_POWERPACK_COMPUTER",
  botEmail: "CEYO_POWERPACK_BOT_EMAIL",
  appBuilder: "CEYO_POWERPACK_APP_BUILDER",
  projectBackend: "CEYO_POWERPACK_BACKEND",
  meetings: "CEYO_POWERPACK_MEETINGS",
  byok: "CEYO_POWERPACK_BYOK",
} as const;
export const powerpackEnabled = (flag: string, env: Record<string, string | undefined> = process.env) => env[flag] === "true";
export const POWERPACK_TOOLS = [
  { name: "computer_run", description: "Run code/commands on your free persistent cloud computer (files survive between runs)." },
  { name: "bot_email_send", description: "Send email from your own bot address." },
  { name: "app_scaffold", description: "Create a real iOS/Android app project (Expo) ready for store builds." },
  { name: "project_backend", description: "Provision built-in database, auth and storage for a project." },
  { name: "meeting_join", description: "Join a Meet/Zoom/Teams meeting, transcribe, and post notes with action items." },
  { name: "byok_connect", description: "Connect your Codex, Claude, Antigravity or OpenCode account so the bot runs on it." },
] as const;
