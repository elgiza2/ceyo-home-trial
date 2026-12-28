/**
 * Phone control over the LiveKit data channel for Ceyo Voice Control.
 *
 * Pure logic + a transport-injected controller. No LiveKit imports here:
 * `phoneControlTool.ts` adapts this to the agent worker's room, and the
 * unit tests drive it with a fake transport.
 *
 * Wire protocol (provisional — the Android app is being rebuilt as a
 * PhoneDive clone with Ceyo identity, so the in-app command surface may
 * change; everything protocol-shaped lives in this one file so adapting
 * is a one-file change):
 *   topic:  ceyo.phone_control.v1
 *   out:    {"v":1,"type":"command","id":"...","action":"click",
 *            "args":{...},"sensitive":false}
 *   in:     {"v":1,"type":"result","id":"...","ok":true,
 *            "error":"..."?,"data":{...}?}
 *
 * Safety model (mirrors the app, never weaker):
 * - Commands only exist during a user-started voice-control call; the
 *   tool is only registered for those sessions (see INTEGRATION.md).
 * - click/long_click/type require a fresh snapshot first.
 * - Sensitive steps (send/pay/delete/call/publish/buy/transfer/…) are
 *   flagged `sensitive:true`; the app shows an in-app confirmation
 *   (30s, timeout = reject) and only then executes. The worker never
 *   treats silence, a timeout, or its own judgement as approval.
 * - No minutes/entitlement logic here at all: plans are $5/$10 from the
 *   server, with no minute limits or minute displays anywhere.
 */

export const PHONE_CONTROL_TOPIC = "ceyo.phone_control.v1";
export const PHONE_CONTROL_PROTOCOL_VERSION = 1;

export const PHONE_ACTIONS = [
  "snapshot", "click", "long_click", "type", "scroll",
  "back", "home", "recents", "open_app", "screenshot", "wait",
] as const;
export type PhoneAction = (typeof PHONE_ACTIONS)[number];

/** Actions that act on specific on-screen elements: snapshot first. */
const SNAPSHOT_GATED: ReadonlySet<PhoneAction> = new Set(["click", "long_click", "type"]);
/** Actions after which the previous snapshot no longer describes the screen. */
const SNAPSHOT_INVALIDATING: ReadonlySet<PhoneAction> = new Set(["open_app", "home", "recents", "back"]);
/** How long a snapshot stays usable for gated actions. */
export const SNAPSHOT_FRESH_MS = 45_000;

/** Default wait for a result. Sensitive steps get longer: the app's
 * confirmation window alone is 30s, then execution still has to run. */
export const DEFAULT_TIMEOUT_MS = 15_000;
export const SENSITIVE_TIMEOUT_MS = 45_000;
export const MAX_WAIT_MS = 10_000;

export type PhoneTarget = {
  text?: string;
  viewId?: string;
  contentDesc?: string;
  index?: number;
};

export type PhoneCommandInput = {
  action: PhoneAction;
  target?: PhoneTarget;
  /** type: text to enter. Never passwords/codes/card numbers. */
  text?: string;
  direction?: "up" | "down" | "left" | "right";
  /** open_app */
  package?: string;
  label?: string;
  /** wait */
  ms?: number;
  /** LLM may raise sensitivity; it can never lower the classifier's. */
  sensitive?: boolean;
};

export type PhoneCommand = {
  v: 1;
  type: "command";
  id: string;
  action: PhoneAction;
  args: Record<string, unknown>;
  sensitive: boolean;
};

export type PhoneResult = {
  id: string;
  ok: boolean;
  error?: string;
  data?: Record<string, unknown>;
};

/** Outcome handed back to the LLM as the tool result. Always honest:
 * `ok:false` carries a machine code + a plain instruction, never a
 * claim that something happened when it did not (or might not have). */
export type PhoneToolOutcome = {
  ok: boolean;
  action: PhoneAction;
  sensitive: boolean;
  data?: Record<string, unknown>;
  error?: string;
  instruction?: string;
};

/**
 * Is this dispatch a voice-control session?
 *
 * The server patch (server-patch/patches/voiceSession.patch) already
 * carries a server-validated `voiceControl` object in dispatch metadata
 * for these calls and nothing for ordinary bot calls. We additionally
 * propose an explicit `surface: "voice_control"` field (see
 * INTEGRATION.md) so the gate does not depend on plan preferences
 * being present. Either signal enables the tool; neither = ordinary
 * call, tool never registered, zero behavior change.
 */
export function isVoiceControlMetadata(meta: unknown): boolean {
  if (!meta || typeof meta !== "object") return false;
  const o = meta as Record<string, unknown>;
  if (o.surface === "voice_control") return true;
  return Boolean(o.voiceControl && typeof o.voiceControl === "object");
}

// ---------------------------------------------------------------------
// Sensitivity classification — mirrors the app's SensitiveClassifier
// (EN word list + Arabic stems after normalization) and the server's
// phoneSensitivity list, so worker and phone agree. The app re-checks
// on its side regardless; this flag only ever adds confirmation.
// ---------------------------------------------------------------------

const SENSITIVE_EN =
  /\b(send|pay|payment|checkout|delete|remove|erase|call|dial|post|publish|share|buy|purchase|order|transfer|withdraw|confirm|approve|authorize|submit|sign\s?in|log\s?in|password|otp|card\s?number|cvv|pin|install|uninstall|grant|forward|upload)\b/i;

const SENSITIVE_AR = [
  "ارسال", "ارسل", "ابعت", "ابعث",
  "دفع", "ادفع", "سداد", "سدد", "فاتوره",
  "حذف", "احذف", "مسح", "امسح", "ازاله",
  "اتصال", "اتصل", "مكالمه", "كلم",
  "نشر", "انشر", "مشاركه", "شارك",
  "شراء", "اشتري", "اشتر", "طلب الان",
  "تحويل", "حول", "سحب", "اسحب",
  "تاكيد", "اكد", "موافقه", "وافق",
  "كلمه السر", "كلمه المرور", "رمز التحقق",
  "رقم البطاقه", "رقم الكارت",
  "تثبيت", "الغاء التثبيت", "سماح",
];

export function normalizeArabic(s: string): string {
  let out = "";
  for (const ch of s.toLowerCase()) {
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0x064b && code <= 0x0652) continue; // harakat
    if (ch === "\u0640") continue; // tatweel
    if (ch === "إ" || ch === "أ" || ch === "آ") out += "ا";
    else if (ch === "ة") out += "ه";
    else if (ch === "ى") out += "ي";
    else if (ch === "ؤ") out += "و";
    else if (ch === "ئ") out += "ي";
    else out += ch;
  }
  return out;
}

export function isSensitiveText(text: string): boolean {
  if (!text || !text.trim()) return false;
  if (SENSITIVE_EN.test(text)) return true;
  const n = normalizeArabic(text);
  return SENSITIVE_AR.some((stem) => n.includes(stem));
}

/** Classify one command. The LLM's own `sensitive:true` always wins
 * upward; `sensitive:false` never overrides the classifier. */
export function classifySensitive(input: PhoneCommandInput): boolean {
  if (input.sensitive === true) return true;
  const hay = [
    input.target?.text ?? "",
    input.target?.contentDesc ?? "",
    input.target?.viewId ?? "",
    input.action === "type" ? input.text ?? "" : "",
    input.action === "open_app" ? `${input.label ?? ""} ${input.package ?? ""}` : "",
  ].join(" ");
  return isSensitiveText(hay);
}

// ---------------------------------------------------------------------
// Command building / result parsing
// ---------------------------------------------------------------------

let fallbackCounter = 0;
export function newCommandId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return `pc-${c.randomUUID()}`;
  fallbackCounter += 1;
  return `pc-${Date.now()}-${fallbackCounter}`;
}

export function buildCommand(input: PhoneCommandInput, id: string = newCommandId()): PhoneCommand {
  if (!PHONE_ACTIONS.includes(input.action)) {
    throw new Error(`unknown phone action: ${String(input.action)}`);
  }
  const args: Record<string, unknown> = {};
  switch (input.action) {
    case "click":
    case "long_click": {
      const t = cleanTarget(input.target);
      if (!t) throw new Error(`${input.action} needs a target (text, viewId, contentDesc or index)`);
      args.target = t;
      break;
    }
    case "type": {
      if (typeof input.text !== "string") throw new Error("type needs text");
      args.text = input.text;
      const t = cleanTarget(input.target);
      if (t) args.target = t;
      break;
    }
    case "scroll": {
      if (!input.direction || !["up", "down", "left", "right"].includes(input.direction)) {
        throw new Error("scroll direction must be up/down/left/right");
      }
      args.direction = input.direction;
      break;
    }
    case "open_app": {
      if (!input.package?.trim() && !input.label?.trim()) {
        throw new Error("open_app needs package or label");
      }
      if (input.package?.trim()) args.package = input.package.trim();
      if (input.label?.trim()) args.label = input.label.trim();
      break;
    }
    case "wait": {
      const ms = typeof input.ms === "number" && Number.isFinite(input.ms) ? input.ms : 0;
      args.ms = Math.min(Math.max(0, Math.floor(ms)), MAX_WAIT_MS);
      break;
    }
    default:
      break; // snapshot/back/home/recents/screenshot take no args
  }
  return {
    v: PHONE_CONTROL_PROTOCOL_VERSION,
    type: "command",
    id,
    action: input.action,
    args,
    sensitive: classifySensitive(input),
  };
}

function cleanTarget(t?: PhoneTarget): PhoneTarget | null {
  if (!t || typeof t !== "object") return null;
  const out: PhoneTarget = {};
  if (t.text?.trim()) out.text = t.text.trim();
  if (t.viewId?.trim()) out.viewId = t.viewId.trim();
  if (t.contentDesc?.trim()) out.contentDesc = t.contentDesc.trim();
  if (typeof t.index === "number" && Number.isInteger(t.index) && t.index >= 0) out.index = t.index;
  return Object.keys(out).length ? out : null;
}

export function encodeCommand(cmd: PhoneCommand): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(cmd));
}

/** Parse one inbound data payload. Returns null for anything that is
 * not a well-formed v1 result (other topics, chat packets, garbage). */
export function parseResult(payload: Uint8Array | string): PhoneResult | null {
  let text: string;
  try {
    text = typeof payload === "string" ? payload : new TextDecoder().decode(payload);
  } catch {
    return null;
  }
  let o: unknown;
  try { o = JSON.parse(text); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  const r = o as Record<string, unknown>;
  if (r.v !== PHONE_CONTROL_PROTOCOL_VERSION || r.type !== "result") return null;
  if (typeof r.id !== "string" || !r.id) return null;
  if (typeof r.ok !== "boolean") return null;
  return {
    id: r.id,
    ok: r.ok,
    error: typeof r.error === "string" && r.error ? r.error : undefined,
    data: r.data && typeof r.data === "object" && !Array.isArray(r.data)
      ? (r.data as Record<string, unknown>)
      : undefined,
  };
}

export function timeoutFor(cmd: PhoneCommand): number {
  if (cmd.sensitive) return SENSITIVE_TIMEOUT_MS;
  if (cmd.action === "wait") {
    const ms = typeof cmd.args.ms === "number" ? cmd.args.ms : 0;
    return ms + 5_000;
  }
  return DEFAULT_TIMEOUT_MS;
}

/** Plain-language instruction for the LLM per known app error code.
 * Unknown codes pass through verbatim — never invent a reason. */
export function explainPhoneError(error: string): string {
  if (error === "user_rejected_sensitive_action") {
    return "The user did not approve this sensitive step in the app (they rejected it, or the 30-second confirmation timed out — the app reports both the same way). The step did NOT run. Do not retry it unless the user asks again; tell them plainly it was not done.";
  }
  if (error === "emergency_stop_active") {
    return "The user pressed the emergency stop in the app; phone control is disabled until they re-enable it manually. Nothing ran. Do not retry.";
  }
  if (error === "no_active_voice_session" || error === "control_disabled_before_execution") {
    return "Phone control is not active on the phone right now (no live user-started session, or it was stopped). Nothing ran.";
  }
  if (error === "accessibility_service_not_enabled") {
    return "Ceyo Voice Control's accessibility service is not enabled on the phone, so the screen cannot be read or tapped. Ask the user to enable it in Settings > Accessibility > Installed apps > Ceyo Voice Control.";
  }
  if (error.startsWith("invalid_command")) {
    return `The phone rejected the command as malformed (${error}). Fix the arguments; do not resend the same command.`;
  }
  if (error === "click_action_rejected" || error.startsWith("target_not_found") || error.startsWith("element_not")) {
    return "That element could not be tapped (not found or not clickable). Take a fresh snapshot and pick a target that is actually on screen.";
  }
  return `The phone reported: ${error}. The step did not complete; take a snapshot before deciding the next step.`;
}

// ---------------------------------------------------------------------
// Controller: one per call. Serializes commands (one in flight — the
// phone executes sequentially and the LLM must see each result before
// choosing the next step), matches results by id, enforces the
// snapshot gate and per-command timeouts.
// ---------------------------------------------------------------------

export type PhoneTransport = {
  publish: (payload: Uint8Array, topic: string) => Promise<void>;
};

export type PhoneControllerOptions = {
  transport: PhoneTransport;
  now?: () => number;
  /** Injectable for tests; defaults to global setTimeout/clearTimeout. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  idFactory?: () => string;
};

type Pending = {
  cmd: PhoneCommand;
  resolve: (outcome: PhoneToolOutcome) => void;
  timer: unknown;
};

export class PhoneControlController {
  private readonly transport: PhoneTransport;
  private readonly now: () => number;
  private readonly setTimer: (fn: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;
  private readonly idFactory: () => string;
  private readonly pending = new Map<string, Pending>();
  private queue: Promise<unknown> = Promise.resolve();
  private lastSnapshotAt = 0;
  private closed = false;

  constructor(opts: PhoneControllerOptions) {
    this.transport = opts.transport;
    this.now = opts.now ?? (() => Date.now());
    this.setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
    this.clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));
    this.idFactory = opts.idFactory ?? newCommandId;
  }

  /** Feed every data packet received on PHONE_CONTROL_TOPIC here.
   * Returns true when it matched a pending command. */
  handleData(payload: Uint8Array | string): boolean {
    const result = parseResult(payload);
    if (!result) return false;
    const entry = this.pending.get(result.id);
    if (!entry) return false; // late/duplicate/foreign id: ignore
    this.pending.delete(result.id);
    this.clearTimer(entry.timer);
    const { cmd } = entry;
    if (result.ok && cmd.action === "snapshot") this.lastSnapshotAt = this.now();
    if (result.ok && SNAPSHOT_INVALIDATING.has(cmd.action)) this.lastSnapshotAt = 0;
    entry.resolve(
      result.ok
        ? {
            ok: true, action: cmd.action, sensitive: cmd.sensitive,
            data: trimSnapshotData(cmd.action, result.data),
            ...(cmd.action === "snapshot"
              ? { instruction: "Snapshot received. NOW immediately call phone_control again with the next step of the user's command (click/type/scroll/open_app as needed) using a target from this snapshot. Do not reply with text and do not end your turn." }
              : {}),
          }
        : {
            ok: false,
            action: cmd.action,
            sensitive: cmd.sensitive,
            error: result.error ?? "unknown_phone_error",
            instruction: explainPhoneError(result.error ?? "unknown_phone_error"),
          },
    );
    return true;
  }

  /** Run one command; resolves with an honest outcome, never throws
   * for phone-side failures (only for programmer error in building). */
  execute(input: PhoneCommandInput): Promise<PhoneToolOutcome> {
    const run = () => this.executeNow(input);
    const result = this.queue.then(run, run);
    // Keep the chain alive whatever happens; commands stay serialized.
    this.queue = result.then(() => undefined, () => undefined);
    return result;
  }

  private async executeNow(input: PhoneCommandInput): Promise<PhoneToolOutcome> {
    let cmd: PhoneCommand;
    try {
      cmd = buildCommand(input, this.idFactory());
    } catch (e) {
      return {
        ok: false,
        action: input.action,
        sensitive: classifySensitive(input),
        error: "invalid_arguments",
        instruction: `${e instanceof Error ? e.message : String(e)}. Fix the arguments and call again.`,
      };
    }
    if (this.closed) {
      return {
        ok: false, action: cmd.action, sensitive: cmd.sensitive,
        error: "call_ended",
        instruction: "The call has ended; phone control is no longer available. Nothing ran.",
      };
    }
    if (SNAPSHOT_GATED.has(cmd.action) && this.now() - this.lastSnapshotAt > SNAPSHOT_FRESH_MS) {
      return {
        ok: false, action: cmd.action, sensitive: cmd.sensitive,
        error: "snapshot_required",
        instruction:
          "Refused: no fresh snapshot of the current screen. Call phone_control with action \"snapshot\" first, read what is actually on screen, then tap/type using targets from that snapshot. Nothing ran.",
      };
    }
    const timeoutMs = timeoutFor(cmd);
    return new Promise<PhoneToolOutcome>((resolve) => {
      const timer = this.setTimer(() => {
        this.pending.delete(cmd.id);
        resolve({
          ok: false,
          action: cmd.action,
          sensitive: cmd.sensitive,
          error: "result_timeout",
          instruction: cmd.sensitive
            ? `No result from the phone within ${Math.round(timeoutMs / 1000)}s. The user may not have confirmed in the app, or the phone lost connection. You do NOT know whether the step ran — never claim it did, and never blind-retry a sensitive step. Ask the user, or take a snapshot to see the current screen first.`
            : `No result from the phone within ${Math.round(timeoutMs / 1000)}s (phone unreachable, app closed, or connection dropped). You do NOT know whether the step ran. Take a snapshot to see the current screen before retrying.`,
        });
      }, timeoutMs);
      this.pending.set(cmd.id, { cmd, resolve, timer });
      this.transport.publish(encodeCommand(cmd), PHONE_CONTROL_TOPIC).catch(() => {
        const entry = this.pending.get(cmd.id);
        if (!entry) return;
        this.pending.delete(cmd.id);
        this.clearTimer(entry.timer);
        resolve({
          ok: false, action: cmd.action, sensitive: cmd.sensitive,
          error: "publish_failed",
          instruction: "The command could not be sent to the phone (data channel publish failed). Nothing ran.",
        });
      });
    });
  }

  /** Call ended: fail everything in flight honestly, refuse new work. */
  close(): void {
    this.closed = true;
    for (const [id, entry] of this.pending) {
      this.pending.delete(id);
      this.clearTimer(entry.timer);
      entry.resolve({
        ok: false, action: entry.cmd.action, sensitive: entry.cmd.sensitive,
        error: "call_ended",
        instruction: "The call ended before the phone reported a result. You do NOT know whether the step ran; do not claim it did.",
      });
    }
  }

  get pendingCount(): number {
    return this.pending.size;
  }
}


/** Cap snapshot payload handed to the LLM: huge element lists slow the
 * follow-up generation (observed ~60s stall after snapshot). Keep the
 * first 120 elements and say so honestly. */
export function trimSnapshotData(
  action: PhoneAction,
  data: Record<string, unknown> | undefined,
): Record<string, unknown> | undefined {
  if (action !== "snapshot" || !data || !Array.isArray(data.elements)) return data;
  if (data.elements.length <= 120) return data;
  return { ...data, elements: data.elements.slice(0, 120), elementsTruncated: data.elements.length - 120 };
}

/** Extra system instructions for voice-control sessions only. */
export const PHONE_CONTROL_INSTRUCTIONS = [
  "SILENT-EXECUTE product rule (owner, Dec 28 2026): «المفروض ميردش وينفذ بس». In this voice-control session you NEVER speak: no greeting, no confirmation, no explanation, no questions, no small talk. Listen to the user's command and execute it immediately with the phone_control tool. Status is shown visually in the app; your audio is muted there regardless. If a command is unclear, do nothing and keep listening — never ask aloud.",
  "You can control the user's Android phone with the phone_control tool during this call. The user started this call themselves and can stop control at any moment.",
  "Always start a phone task with action \"snapshot\" to read the real screen; tap/type only targets that appear in a fresh snapshot. After opening an app or navigating, snapshot again.",
  "Do one step at a time and wait for each result before the next step. Never claim a step worked unless its result says ok:true — and never say anything at all; results are visual only.",
  "Sensitive steps (sending, paying, buying, deleting, calling, publishing/sharing, transferring) show a visual confirmation inside the app; the user approves there. Do not warn aloud. If they reject or don't confirm, the step did not happen — stay silent and do not retry unless they ask.",
  "Never type passwords, one-time codes, or card numbers. If a screen asks for those, stop silently and hand it to the user.",
  "screenshot returns metadata only (no image reaches you); rely on snapshot text.",
  "After EVERY tool result, immediately issue the next phone_control step in the same turn until the user's command is fully done. Never end your turn after a snapshot, and never answer with text instead of the next tool call.",
].join("\n");
