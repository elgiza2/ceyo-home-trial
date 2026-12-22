/**
 * Ceyo Control (separate Android companion, si.ceyo.control) server side.
 * Link flow: the phone starts a pairing (code + secret, both hashed at
 * rest), opens ceyo.si/link?code=… in the browser, the signed-in user
 * approves there, and the phone claims a device token with its secret.
 * Commands come from Ceyo chat/voice (phone_control; ordinary steps immediate, sensitive steps approval-gated) and
 * are polled by the phone. Tables: control_pairings / control_devices /
 * control_commands (docs/sql/20261220-control-link.sql). Until that SQL is
 * applied every call fails with a clear "not set up yet" error.
 */
export const CONTROL_NOT_SETUP =
  "Ceyo Control is not set up on the server yet (control tables missing).";

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const randomHex = (bytes: number) =>
  [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
export const newPairingCode = () =>
  String(crypto.getRandomValues(new Uint32Array(1))[0] % 900000 + 100000);
export const newPairSecret = () => randomHex(32);
export const newDeviceToken = () => `ceyo_ctrl_${randomHex(32)}`;
export const isDeviceToken = (t: string) => t.startsWith("ceyo_ctrl_");

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any; // control tables not in generated types yet
}
function checked(r: any) {
  if (r.error) {
    if (/control_(pairings|devices|commands)/.test(r.error.message || "")) {
      throw new Error(CONTROL_NOT_SETUP);
    }
    throw new Error(r.error.message);
  }
  return r.data;
}

/** Instant handoff: same-instance waiters wake the moment a command is
 * enqueued / a result lands; DB re-checks below are only the cross-instance
 * fallback, so voice -> phone -> voice no longer waits on poll ticks. */
const waiters = new Map<string, Set<() => void>>();
function wake(key: string) {
  const set = waiters.get(key); if (!set) return;
  waiters.delete(key); for (const fn of set) fn();
}
function waitWake(key: string, ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => { clearTimeout(t); waiters.get(key)?.delete(done); resolve(); };
    const t = setTimeout(done, ms);
    if (!waiters.has(key)) waiters.set(key, new Set());
    waiters.get(key)!.add(done);
  });
}
const deviceCache = new Map<string, { id: string; name: string; at: number }>();

/** In-memory attempt throttle (per key bucket passed in). */
const attempts = new Map<string, { count: number; resetAt: number }>();
export function controlRateLimited(key: string, now = Date.now(), limit = 20): boolean {
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    if (attempts.size > 5000) for (const [k, v] of attempts) if (v.resetAt < now) attempts.delete(k);
    return false;
  }
  entry.count += 1;
  return entry.count > limit;
}

/** Phone starts linking. Returns the code to show/open and the claim secret. */
export async function startPairing(input: { deviceName?: string }, rateKey: string) {
  if (controlRateLimited(`start:${rateKey}`)) throw new Error("Too many link attempts. Wait a few minutes.");
  const db = await admin();
  const code = newPairingCode();
  const secret = newPairSecret();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  checked(await db.from("control_pairings").insert({
    code_hash: await sha256Hex(code),
    secret_hash: await sha256Hex(secret),
    device_name: (input.deviceName || "Android phone").slice(0, 80),
    expires_at: expiresAt,
  }));
  return { code, secret, expiresAt, linkUrl: `https://ceyo.si/link?code=${code}` };
}

/** Signed-in user approves the phone on ceyo.si/link. */
export async function approvePairing(userId: string, code: string) {
  // 6-digit codes are guessable: cap approvals per account and globally.
  if (controlRateLimited(`approve:${userId}`, Date.now(), 10) || controlRateLimited("approve:global", Date.now(), 200)) {
    throw new Error("Too many link attempts. Wait a few minutes.");
  }
  const db = await admin();
  const codeHash = await sha256Hex(code.replace(/[-\\s]/g, ""));
  const row = checked(await db.from("control_pairings").select("code_hash,device_name")
    .eq("code_hash", codeHash).is("approved_user_id", null).is("claimed_at", null)
    .gt("expires_at", new Date().toISOString()).maybeSingle());
  if (!row) throw new Error("This link code is wrong or expired. Start again in the Ceyo Control app.");
  const updated = checked(await db.from("control_pairings")
    .update({ approved_user_id: userId, approved_at: new Date().toISOString() })
    .eq("code_hash", codeHash).is("approved_user_id", null).select("code_hash"));
  if (!updated?.length) throw new Error("This link code was already approved.");
  return { ok: true, deviceName: row.device_name || "Android phone" };
}

/** Phone claims its device token once approved. Pending is not an error. */
export async function claimPairing(input: { code: string; secret: string }, rateKey: string) {
  if (controlRateLimited(`claim:${rateKey}`)) throw new Error("Too many link attempts. Wait a few minutes.");
  const db = await admin();
  const codeHash = await sha256Hex(input.code.replace(/[-\\s]/g, ""));
  const row = checked(await db.from("control_pairings").select("*")
    .eq("code_hash", codeHash).gt("expires_at", new Date().toISOString()).maybeSingle());
  if (!row || row.secret_hash !== (await sha256Hex(input.secret))) {
    throw new Error("Link code is wrong or expired. Start again in the app.");
  }
  if (row.claimed_at) throw new Error("This link code was already used. Start again in the app.");
  if (!row.approved_user_id) return { status: "pending" as const };
  const claimed = checked(await db.from("control_pairings")
    .update({ claimed_at: new Date().toISOString() })
    .eq("code_hash", codeHash).is("claimed_at", null).select("code_hash"));
  if (!claimed?.length) throw new Error("This link code was already used. Start again in the app.");
  const token = newDeviceToken();
  const device = checked(await db.from("control_devices").insert({
    user_id: row.approved_user_id,
    name: row.device_name || "Android phone",
    token_hash: await sha256Hex(token),
    last_seen_at: new Date().toISOString(),
  }).select("id,name").single());
  return { status: "linked" as const, device_id: device.id, device_token: token, device_name: device.name };
}

export async function authenticateControlDevice(request: Request) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!isDeviceToken(token)) throw new Error("Invalid device token");
  const db = await admin();
  const device = checked(await db.from("control_devices").select("id,user_id,name")
    .eq("token_hash", await sha256Hex(token)).is("revoked_at", null).maybeSingle());
  if (!device) throw new Error("This phone was unlinked. Link it again in Ceyo Control.");
  return { db, device };
}

async function claimQueued(db: any, deviceId: string) {
  const rows = checked(await db.from("control_commands").select("id,command,args")
    .eq("device_id", deviceId).eq("status", "queued").order("created_at").limit(3));
  if (rows?.length) {
    const claimed = checked(await db.from("control_commands").update({ status: "sent" })
      .in("id", rows.map((r: any) => r.id)).eq("status", "queued").select("id"));
    const ids = new Set((claimed ?? []).map((r: any) => r.id));
    return rows.filter((r: any) => ids.has(r.id));
  }
  return [];
}

/**
 * Live direct connection (SSE): the phone holds ONE stream open; commands
 * are pushed the instant they are inserted (Supabase Realtime + same-instance
 * wake). No polling requests from the phone. Heartbeat comments keep the
 * connection alive through proxies; on drop the phone reconnects and any
 * queued command is claimed immediately on the new stream.
 */
export async function streamControlCommands(request: Request): Promise<Response> {
  const { db, device } = await authenticateControlDevice(request);
  void db.from("control_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id).then(()=>undefined,()=>undefined);
  const enc = new TextEncoder();
  let closed = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let channel: any = null;
  let wakeLoop: (() => void) | null = null;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        if (closed) return;
        try { controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)); } catch { closed = true; }
      };
      const pushQueued = async () => {
        try { for (const c of await claimQueued(db, device.id)) send("command", c); } catch { /* next event/reconnect retries */ }
      };
      send("ready", { device: device.name });
      await pushQueued();
      try {
        channel = db.channel(`control-live-${device.id}-${crypto.randomUUID()}`)
          .on("postgres_changes",
            { event: "INSERT", schema: "public", table: "control_commands", filter: `device_id=eq.${device.id}` },
            () => { void pushQueued(); })
          .subscribe();
      } catch { channel = null; }
      // Server-side safety claim: Realtime can miss/delay (subscribe race,
      // cross-instance insert); never leave a command queued unseen.
      const claimTimer = setInterval(() => { if (!closed) void pushQueued(); }, 700);
      (stream as any)._claimTimer = claimTimer;
      heartbeat = setInterval(() => {
        if (closed) return;
        try { controller.enqueue(enc.encode(`: ping ${Date.now()}\n\n`)); } catch { closed = true; }
      }, 15_000);
      // Same-instance fast path: runPhoneTask wakes us with zero DB round-trip wait.
      void (async () => {
        while (!closed) {
          await new Promise<void>((resolve) => { wakeLoop = resolve; });
          if (!closed) await pushQueued();
        }
      })();
      (stream as any)._wake = () => wakeLoop?.();
      const wakeFn = () => wakeLoop?.();
      if (!liveStreams.has(device.id)) liveStreams.set(device.id, new Set());
      liveStreams.get(device.id)!.add(wakeFn);
      (stream as any)._wakeFn = wakeFn;
      request.signal?.addEventListener("abort", () => { closed = true; wakeLoop?.(); }, { once: true });
    },
    cancel() {
      closed = true;
      if (heartbeat) clearInterval(heartbeat);
      if ((stream as any)._claimTimer) clearInterval((stream as any)._claimTimer);
      liveStreams.get(device.id)?.delete((stream as any)._wakeFn);
      wakeLoop?.();
      try { if (channel) void db.removeChannel(channel); } catch { /* gone */ }
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
const liveStreams = new Map<string, Set<() => void>>();

/** Back-compat for older app versions only; new app uses the live stream. */
export async function pollControlCommands(request: Request) {
  const { db, device } = await authenticateControlDevice(request);
  const waitMs = Math.min(25_000, Math.max(0, Number(new URL(request.url).searchParams.get("wait") || 0) * 1000));
  const deadline = Date.now() + waitMs;
  for (;;) {
    const rows = await claimQueued(db, device.id);
    if (rows.length) return { commands: rows };
    const left = deadline - Date.now();
    if (left <= 0) return { commands: [] };
    await waitWake(`device:${device.id}`, Math.min(left, 1000));
  }
}

export async function postControlResult(
  request: Request,
  body: { command_id: string; ok: boolean; result?: unknown; error?: string },
) {
  const { db, device } = await authenticateControlDevice(request);
  let result = body.result ?? null;
  if (JSON.stringify(result ?? "").length > 200_000) result = { truncated: true };
  const updated = checked(await db.from("control_commands").update({
    status: body.ok ? "done" : "error",
    result,
    error: body.ok ? null : String(body.error || "Command failed").slice(0, 500),
    completed_at: new Date().toISOString(),
  }).eq("id", body.command_id).eq("device_id", device.id)
    .in("status", ["queued", "sent"]).select("id"));
  if (!updated?.length) throw new Error("Command not found for this phone");
  wake(`command:${body.command_id}`);
  return { ok: true };
}

export async function unlinkControlDevice(request: Request) {
  const { db, device } = await authenticateControlDevice(request);
  checked(await db.from("control_devices")
    .update({ revoked_at: new Date().toISOString() }).eq("id", device.id).select("id"));
  return { ok: true };
}

/** Enqueue a phone task from Ceyo chat and wait briefly for the result. */
export async function runPhoneTask(userId: string, task: string, waitMs = 55_000, opts: { sensitiveApproved?: boolean; source?: "chat" | "voice"; commandId?: string } = {}) {
  const clean = task.trim().slice(0, 1000);
  if (!clean) throw new Error("Write the phone task first.");
  if (/password|otp|verification code|card number|pin code/i.test(clean)) {
    throw new Error("Ceyo Control never types passwords, codes or card numbers. The user does that step.");
  }
  const db = await admin();
  let device = deviceCache.get(userId);
  if (!device || Date.now() - device.at > 60_000) {
    const found = checked(await db.from("control_devices").select("id,name,last_seen_at")
      .eq("user_id", userId).is("revoked_at", null)
      .order("last_seen_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle());
    if (!found) {
      deviceCache.delete(userId);
      throw new Error("No phone linked. Install Ceyo Control from ceyo.si/control and link this account first.");
    }
    device = { id: found.id, name: found.name, at: Date.now() };
    deviceCache.set(userId, device);
  }
  // Deterministic commandId (voice turn) makes retries idempotent, so the
  // fast path can fire before any replay/save checks without double taps.
  const insert = await db.from("control_commands").insert({
    ...(opts.commandId ? { id: opts.commandId } : {}),
    device_id: device.id, user_id: userId, command: "phone_task", args: { task: clean, sensitive_approved: opts.sensitiveApproved === true, source: opts.source || "chat" },
  }).select("id").maybeSingle();
  let row = insert.data;
  if (insert.error) {
    if (opts.commandId && /duplicate|unique/i.test(insert.error.message || "")) row = { id: opts.commandId };
    else throw new Error(insert.error.message);
  }
  wake(`device:${device.id}`); liveStreams.get(device.id)?.forEach((fn) => fn());
  const deadline = Date.now() + waitMs;
  for (;;) {
    const current = checked(await db.from("control_commands")
      .select("status,result,error").eq("id", row.id).maybeSingle());
    if (current?.status === "done") return { device: device.name, result: current.result };
    if (current?.status === "error" || current?.status === "denied") {
      throw new Error(current.error || "The phone refused the task");
    }
    const left = deadline - Date.now();
    if (left <= 0) break;
    // Cross-instance: result wake is in-memory only, so re-check DB fast
    // instead of hanging the full wait when another instance got the result.
    await waitWake(`command:${row.id}`, Math.min(left, 200));
  }
  return {
    device: device.name, pending: true, command_id: row.id,
    note: "Task sent to the phone; it has not answered yet (offline, or waiting for approval on the phone).",
  };
}
