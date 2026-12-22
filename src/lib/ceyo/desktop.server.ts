/**
 * Ceyo Desktop server side: pairing codes, device tokens, command queue.
 * Tables: desktop_pairing_codes / desktop_devices / desktop_commands
 * (schema request: ~/workspace/ceyo-desktop-lovable-request.md — until the
 * tables exist every call fails with a clear "not set up yet" error).
 * Codes and device tokens are stored only as sha256 hashes.
 */
export const DESKTOP_COMMANDS = [
  "ping", "system_info", "screenshot", "open_app", "mouse_move",
  "mouse_click", "keyboard_type", "keyboard_key", "shell",
  "files_list", "files_read",
  "web_open", "web_navigate", "web_click", "web_type", "web_key",
  "web_read", "web_list_tabs", "web_screenshot", "web_back", "web_close",
] as const;
export type DesktopCommand = (typeof DESKTOP_COMMANDS)[number];
/** Commands that change things on the computer: chat approval + local approval. */
export const DANGEROUS_DESKTOP_COMMANDS: ReadonlySet<string> = new Set([
  "open_app", "mouse_click", "keyboard_type", "keyboard_key", "shell", "files_read",
  "web_open", "web_navigate", "web_click", "web_type", "web_key", "web_close",
]);
export const isDangerousDesktopCommand = (c: string) => DANGEROUS_DESKTOP_COMMANDS.has(c);

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const newPairingCode = () =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
export const newDeviceToken = () =>
  `ceyo_desk_${[...crypto.getRandomValues(new Uint8Array(32))].map((b) => b.toString(16).padStart(2, "0")).join("")}`;

const NOT_SETUP = "Computer pairing is not set up on the server yet.";
async function admin() {
  // The project URL is a public value with a bundled fallback
  // (supabaseServerConfig); only the service-role key must come from the
  // host env. Building the client here keeps a missing SUPABASE_URL on
  // Vercel from breaking pairing, and a missing service key surfaces as
  // a plain "not set up" message instead of raw env-var names in the UI.
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = await import("@/lib/api/supabaseServerConfig");
  if (!SUPABASE_SERVICE_ROLE_KEY) {
    console.error("[desktop] SUPABASE_SERVICE_ROLE_KEY/CEYO_SERVICE_ROLE_KEY missing in server env");
    throw new Error(NOT_SETUP);
  }
  const { createClient } = await import("@supabase/supabase-js");
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as any; // desktop tables not in generated types yet
}
function checked(r: any) {
  if (r.error) {
    if (/desktop_(pairing_codes|devices|commands)/.test(r.error.message || "")) throw new Error(NOT_SETUP);
    throw new Error(r.error.message);
  }
  return r.data;
}

export async function createPairingCode(userId: string) {
  const db = await admin();
  // A new code invalidates every earlier unused code for this account.
  await db.from("desktop_pairing_codes")
    .update({ used_at: new Date().toISOString() })
    .eq("user_id", userId).is("used_at", null);
  // code_hash is the primary key and used/expired rows used to stay
  // forever: with only 900k possible codes, inserts eventually collide
  // with an old row (birthday bound ~1k codes ever issued) and code
  // creation starts failing at random. Drop expired rows, and retry
  // with a fresh code if this one is somehow still taken.
  await db.from("desktop_pairing_codes").delete()
    .lt("expires_at", new Date().toISOString());
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = newPairingCode();
    const inserted = await db.from("desktop_pairing_codes").insert({
      code_hash: await sha256Hex(code), user_id: userId, expires_at: expiresAt,
    });
    if (!inserted.error) return { code, expiresAt };
    if (!/duplicate|unique|already exists/i.test(inserted.error.message || "")) {
      checked(inserted); // throws the real error (incl. not-set-up)
    }
  }
  throw new Error("Could not create a pairing code. Try again.");
}

/** In-memory pair-attempt throttle (per code hash + IP bucket passed in). */
const pairAttempts = new Map<string, { count: number; resetAt: number }>();
export function pairRateLimited(key: string, now = Date.now(), limit = 10): boolean {
  const entry = pairAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    pairAttempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    if (pairAttempts.size > 5000) for (const [k, v] of pairAttempts) if (v.resetAt < now) pairAttempts.delete(k);
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

export async function pairDevice(input: { code: string; name: string; os?: string; agentVersion?: string }, rateKey: string) {
  if (pairRateLimited(rateKey) || pairRateLimited("pair:global", Date.now(), 200)) throw new Error("Too many pairing attempts. Wait a few minutes.");
  const db = await admin();
  const codeHash = await sha256Hex(input.code.replace(/[-\s]/g, ""));
  const row = checked(await db.from("desktop_pairing_codes").select("*")
    .eq("code_hash", codeHash).is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle());
  if (!row) throw new Error("Pairing code is wrong or expired. Create a new one in Ceyo Settings.");
  const claimed = checked(await db.from("desktop_pairing_codes")
    .update({ used_at: new Date().toISOString() }).eq("code_hash", codeHash).is("used_at", null).select("code_hash"));
  if (!claimed?.length) throw new Error("Pairing code was already used.");
  const token = newDeviceToken();
  const device = checked(await db.from("desktop_devices").insert({
    user_id: row.user_id, name: input.name.slice(0, 80) || "Computer",
    os: input.os?.slice(0, 40) || null, agent_version: input.agentVersion?.slice(0, 40) || null,
    token_hash: await sha256Hex(token), last_seen_at: new Date().toISOString(),
  }).select("id,name").single());
  return { device_id: device.id, device_token: token };
}

export async function authenticateDevice(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token.startsWith("ceyo_desk_")) throw new Error("Invalid device token");
  const db = await admin();
  const device = checked(await db.from("desktop_devices").select("id,user_id,name")
    .eq("token_hash", await sha256Hex(token)).is("revoked_at", null).maybeSingle());
  if (!device) throw new Error("Device was revoked or token is invalid");
  return { db, device };
}

export async function pollCommands(request: Request) {
  const { db, device } = await authenticateDevice(request);
  await db.from("desktop_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id);
  // Commands expire after 2 minutes: a shell/mouse/keyboard command queued
  // while the computer was offline must never execute on reconnect.
  const cutoff = new Date(Date.now() - 2 * 60_000).toISOString();
  await db.from("desktop_commands")
    .update({ status: "error", error: "Command expired before the computer received it", completed_at: new Date().toISOString() })
    .eq("device_id", device.id).in("status", ["queued", "sent"]).lt("created_at", cutoff);
  const rows = checked(await db.from("desktop_commands").select("id,command,args")
    .eq("device_id", device.id).eq("status", "queued").gte("created_at", cutoff).order("created_at").limit(5));
  if (rows?.length) {
    await db.from("desktop_commands").update({ status: "sent" })
      .in("id", rows.map((r: any) => r.id)).eq("status", "queued");
  }
  return { commands: rows ?? [] };
}

export async function postResult(request: Request, body: { command_id: string; ok: boolean; result?: unknown; error?: string }) {
  const { db, device } = await authenticateDevice(request);
  // Screenshot base64 stays inline (capped) until a storage bucket exists.
  let result = body.result ?? null;
  const json = JSON.stringify(result ?? "");
  if (json.length > 900_000) result = { truncated: true, note: "Result too large to store" };
  const updated = checked(await db.from("desktop_commands").update({
    status: body.ok ? "done" : "error", result,
    error: body.ok ? null : String(body.error || "Command failed").slice(0, 500),
    completed_at: new Date().toISOString(),
  }).eq("id", body.command_id).eq("device_id", device.id).in("status", ["queued", "sent"]).select("id"));
  if (!updated?.length) throw new Error("Command not found for this device");
  return { ok: true };
}

export async function listDevices(userId: string) {
  const db = await admin();
  return checked(await db.from("desktop_devices")
    .select("id,name,os,agent_version,last_seen_at,created_at")
    .eq("user_id", userId).is("revoked_at", null).order("created_at", { ascending: false })) ?? [];
}

export async function revokeDevice(userId: string, deviceId: string) {
  const db = await admin();
  const updated = checked(await db.from("desktop_devices")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", deviceId).eq("user_id", userId).is("revoked_at", null).select("id"));
  if (!updated?.length) throw new Error("Device not found");
  return { ok: true };
}

/** Enqueue for the user's most recently seen device and wait for the result. */
export async function runDesktopCommand(userId: string, command: DesktopCommand, args: Record<string, unknown>, waitMs = 25_000) {
  const db = await admin();
  const device = checked(await db.from("desktop_devices").select("id,name,last_seen_at")
    .eq("user_id", userId).is("revoked_at", null)
    .order("last_seen_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle());
  if (!device) throw new Error("No computer connected. Connect one in Settings > Agent Computer > Ceyo Desktop.");
  const row = checked(await db.from("desktop_commands").insert({
    device_id: device.id, user_id: userId, command, args,
  }).select("id").single());
  const deadline = Date.now() + waitMs;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    const current = checked(await db.from("desktop_commands")
      .select("status,result,error").eq("id", row.id).maybeSingle());
    if (current?.status === "done") return { device: device.name, result: current.result };
    if (current?.status === "error" || current?.status === "denied") {
      throw new Error(current.error || "The computer refused the command");
    }
  }
  // Timed out still queued = never received: cancel it so it cannot run later.
  const cancelled = checked(await db.from("desktop_commands")
    .update({ status: "error", error: "Command timed out before the computer received it", completed_at: new Date().toISOString() })
    .eq("id", row.id).eq("status", "queued").select("id"));
  if (cancelled?.length) throw new Error("The computer did not receive the command in time. It was cancelled and will not run later.");
  return { device: device.name, pending: true, command_id: row.id,
    note: "Command sent; the computer has not answered yet (it may be waiting for approval on the computer)." };
}
