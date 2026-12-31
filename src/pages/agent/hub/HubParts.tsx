import { botTintTable, lookFor, normalizeBotShape, shapeImage, shapeLive, shapeLuminance, shapeStyle, type BotLook } from "./botLooks";
import { memo, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { readGroupAvatar } from "./chatPrefs";
import { Bot, Check, ChevronLeft, ChevronRight, Loader2, Mic, Plus, Search, Users, X } from "lucide-react";
import type { OrbState } from "@/components/agent/AgentOrb";
import type { AgentColor, AgentInfo } from "@/lib/agentsky/client";
import type { AgentGroup } from "./hubStorage";

export type HubLang = "en" | "ar";

export function useGroupAvatar(id: string) {
  const [v, setV] = useState<string | null>(null);
  useEffect(() => {
    const read = () => setV(readGroupAvatar(id));
    read();
    window.addEventListener("ceyo-group-avatar", read);
    return () => window.removeEventListener("ceyo-group-avatar", read);
  }, [id]);
  return v;
}

/** Live bots (owner-approved preview v22, Dec 29, 2026): our own nine
 *  characters with their own original eyes as a separate layer — face
 *  reactions (blink, focus, curiosity, thinking tilt, happy, surprise,
 *  sleep), body modes, and the blue status badge riding the top-left of
 *  the head (dots that stretch into Working/Done). No redrawn/composite
 *  eyes, no icons on them, no yellow presence dot. CSS-driven modes (one
 *  timer per avatar) instead of a per-frame loop, so lists stay smooth. */
export type LiveBotMode = "idle" | "working" | "look-r" | "curious" | "thinking" | "look-l" | "happy" | "sleep" | "pop";
const LIVE_SEQ: { mode: LiveBotMode; ms: number }[] = [
  { mode: "idle", ms: 2100 }, { mode: "working", ms: 3000 }, { mode: "look-r", ms: 1900 },
  { mode: "curious", ms: 2400 }, { mode: "thinking", ms: 2600 }, { mode: "look-l", ms: 1900 },
  { mode: "happy", ms: 2100 }, { mode: "sleep", ms: 3200 }, { mode: "pop", ms: 1200 },
];
const STATE_MODE: Partial<Record<OrbState, LiveBotMode>> = {
  tool: "working", talking: "working", thinking: "thinking", done: "happy",
  sleeping: "sleep", error: "pop", awakening: "pop",
};
function liveHash(value: string) { let h = 0; for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) | 0; return Math.abs(h); }
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

// Memoised: a chat window holds dozens of avatars and streaming re-renders
// the list per frame; each avatar otherwise re-read its stored look.
// The ceyo-bot-look listener inside still forces a refresh on look change.
export const BotAvatar = memo(function BotAvatar({
  agent,
  size = 46,
  state = "idle",
  className = "",
  look,
  context,
}: {
  agent: Pick<AgentInfo, "name" | "color" | "isDefault" | "look"> & { id?: string };
  size?: number;
  state?: OrbState;
  className?: string;
  look?: BotLook;
  /** "chat": badge + sleep only here, while working inside the chat.
   *  "plain": create/edit picker — clean, no additions/interactions,
   *  blinking only. Default (everywhere else): no badge, no sleep. */
  context?: "chat" | "plain";
}) {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force((n) => n + 1); window.addEventListener("ceyo-bot-look", f); return () => window.removeEventListener("ceyo-bot-look", f); }, []);
  const raw = look || lookFor(agent);
  const resolved = { ...raw, shape: normalizeBotShape(raw.shape) };
  const live = shapeLive(resolved.shape);
  const img = live?.body || shapeImage(resolved.shape);
  const tintTable = img ? botTintTable(resolved.hex, shapeLuminance(resolved.shape)) : null;
  const tintId = `cc-tint-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const seed = liveHash(agent.id || agent.name || resolved.shape);
  const plain = context === "plain";
  const inChat = context === "chat";
  const seq = inChat ? LIVE_SEQ : LIVE_SEQ.filter((x) => x.mode !== "sleep");
  const fixedRaw = STATE_MODE[state];
  const fixed = plain ? undefined : (!inChat && fixedRaw === "sleep" ? undefined : fixedRaw);
  const cycle = !plain && !fixed && size >= 40 && !reducedMotion();
  const [step, setStep] = useState(seed % seq.length);
  const [override, setOverride] = useState<LiveBotMode | null>(!plain && state === "hello" ? "happy" : null);
  const [spin, setSpin] = useState(0);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLSpanElement>(null);
  const press = useRef<{ id: number; x: number; y: number; moved: boolean; long: boolean; timer: number; lastTap: number }>({ id: -1, x: 0, y: 0, moved: false, long: false, timer: 0, lastTap: 0 });
  const interactive = !plain && size >= 54 && !!live;
  const mode: LiveBotMode = plain ? "idle" : (override || fixed || (cycle ? seq[step % seq.length].mode : "idle"));

  // Autonomous mode cycle, phase-offset per bot so a list never moves in
  // lockstep. Paused while an interaction override is showing.
  useEffect(() => {
    if (!cycle || override) return;
    const t = window.setTimeout(() => setStep((s) => (s + 1) % seq.length), seq[step % seq.length].ms + (seed % 450));
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cycle, override, step, seed, inChat]);

  // A tapped bot makes its neighbours look at it (preview v21/v22).
  useEffect(() => {
    if (plain || size < 40) return;
    const onReact = (e: Event) => {
      const from = (e as CustomEvent<string>).detail;
      if (!from || from === (agent.id || agent.name) || fixed) return;
      setOverride(seed % 2 ? "look-r" : "look-l");
      window.setTimeout(() => setOverride((o) => (o === "look-r" || o === "look-l" ? null : o)), 950);
    };
    window.addEventListener("ceyo-bot-react", onReact);
    return () => window.removeEventListener("ceyo-bot-react", onReact);
  }, [plain, size, agent.id, agent.name, fixed, seed]);

  useEffect(() => {
    if (state !== "hello") return;
    const t = window.setTimeout(() => setOverride((o) => (o === "happy" ? null : o)), 1600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const react = () => window.dispatchEvent(new CustomEvent("ceyo-bot-react", { detail: agent.id || agent.name }));
  const setStage = (x: number, y: number, r: number, spring = false) => {
    const el = stageRef.current; if (!el) return;
    el.style.transition = spring ? "transform .55s cubic-bezier(.34,1.56,.64,1)" : "none";
    el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${r}deg)`;
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (!interactive) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    press.current = { ...press.current, id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, long: false };
    window.clearTimeout(press.current.timer);
    press.current.timer = window.setTimeout(() => {
      if (!press.current.moved) { press.current.long = true; setOverride(inChat ? "sleep" : "pop"); }
    }, 560);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (!interactive) return;
    const p = press.current;
    if (p.id === e.pointerId && e.buttons) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(dx, dy) > 7) { p.moved = true; window.clearTimeout(p.timer); setDragging(true); }
      if (p.moved) setStage(Math.max(-70, Math.min(70, dx)), Math.max(-55, Math.min(55, dy)), Math.max(-16, Math.min(16, dx * 0.22)));
    } else if (e.pointerType === "mouse") {
      const r = e.currentTarget.getBoundingClientRect();
      const hx = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5));
      const hy = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5));
      setStage(hx * size * 0.09, hy * size * 0.05, hx * 7);
    }
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLSpanElement>) => {
    if (!interactive) return;
    const p = press.current;
    if (p.id !== e.pointerId) return;
    window.clearTimeout(p.timer);
    setDragging(false);
    setStage(0, 0, 0, true);
    p.id = -1;
    if (p.long) { setOverride("pop"); window.setTimeout(() => setOverride(null), 1200); return; }
    if (p.moved) return;
    const now = performance.now();
    if (now - p.lastTap < 340) { p.lastTap = 0; setSpin((s) => s + 1); setOverride("happy"); react(); window.setTimeout(() => setOverride(null), 1400); }
    else {
      p.lastTap = now; setOverride("happy"); react();
      window.setTimeout(() => setOverride("working"), 1150);
      window.setTimeout(() => setOverride((o) => (o === "working" ? null : o)), 4150);
    }
  };
  const onPointerLeave = () => { if (interactive && press.current.id < 0) setStage(0, 0, 0, true); };

  // Badge above the head only inside the chat, only while working.
  const workingNow = mode === "working" || mode === "thinking" || (mode === "happy" && fixed === "happy");
  const showBadge = false; // Owner: no Working badge above the bot; the status line beside it says it.
  const badgeOpen = showBadge;
  return (
    <span
      className={`hub-bot-avatar hub-live-bot ${plain ? "hub-live-plain" : ""} m-${mode} ${dragging ? "dragging" : ""} ${badgeOpen ? "show-badge" : ""} ${agent.isDefault && !look ? "hub-primary-orb" : ""} ${className}`}
      data-agent-color={agent.color}
      data-look={resolved.shape}
      data-live-mode={mode}
      style={{ ...(shapeStyle(resolved) as CSSProperties), width: size, height: size, "--u": `${size / 112}px`, "--ey": live?.eyeY || "50%", "--blink-delay": `${(seed % 2800) / 1000}s` } as CSSProperties}
      aria-hidden="true"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={onPointerLeave}
    >
      {showBadge && (
        <span className="hub-live-badge">
          <span className="hub-live-dots"><i /><i /><i /></span>
          <span className="hub-live-badge-txt">{mode === "happy" && !dragging ? "Done" : "Working"}</span>
        </span>
      )}
      <span className="hub-live-stage" ref={stageRef}>
        <span className="hub-live-face" key={spin} data-spin={spin || undefined}>
          {tintTable && (
            <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
              <defs>
                <filter id={tintId} colorInterpolationFilters="sRGB">
                  <feColorMatrix type="matrix" values="0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0.2126 0.7152 0.0722 0 0 0 0 0 1 0" />
                  <feComponentTransfer>
                    <feFuncR type="table" tableValues={tintTable.r} />
                    <feFuncG type="table" tableValues={tintTable.g} />
                    <feFuncB type="table" tableValues={tintTable.b} />
                  </feComponentTransfer>
                </filter>
              </defs>
            </svg>
          )}
          {img && <img className="hub-bot-img hub-live-body" src={img} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false} data-tint={resolved.hex} style={tintTable ? { filter: `url(#${tintId})` } : undefined} />}
          {live && <span className="hub-live-eyes"><img className="hub-live-eyes-img" src={live.eyes} alt="" width={size} height={size} loading="lazy" decoding="async" draggable={false} /></span>}
        </span>
      </span>
    </span>
  );
});


/** Compact member portraits occupy the same home-list slot as a single bot. */
export function GroupRowAvatar({ label, portraits }: { label: string; portraits: ReactNode[] }) {
  return <span className="hub-row-avatars" aria-label={label}>
    {portraits.slice(0, 3).map((portrait, index) => <span className="hub-row-avatar-member" key={index}>{portrait}</span>)}
    {portraits.length > 3 && <span className="hub-row-avatar-more">+{portraits.length - 3}</span>}
    {!portraits.length && <Users size={24} aria-hidden />}
  </span>;
}

export function GroupAvatar({
  group,
  agents,
  size = 42,
  className = "",
}: {
  group: AgentGroup;
  agents: AgentInfo[];
  size?: number;
  className?: string;
}) {
  const members = group.memberIds
    .map((id) => agents.find((agent) => agent.id === id))
    .filter((agent): agent is AgentInfo => !!agent)
    .slice(0, 3);
  const remaining = Math.max(0, group.memberIds.length - members.length);
  const custom = useGroupAvatar(group.id);
  if (custom) return <img className={`hub-group-avatar-img ${className}`} src={custom} alt={group.name} width={size * 1.6} height={size * 1.6} loading="lazy" decoding="async" style={{ width: size * 1.6, height: size * 1.6 }} />;
  return (
    <span className={`hub-group-avatar ${className}`} aria-label={group.name}>
      {members.map((agent, index) => (
        <span className={`hub-group-member hub-group-member-${index + 1}`} key={agent.id}>
          <BotAvatar agent={agent} size={size} />
        </span>
      ))}
      {remaining > 0 && <span className="hub-group-more">+{remaining}</span>}
      {!members.length && <Users size={size * 0.65} aria-hidden />}
    </span>
  );
}

export function HubIconButton({
  label,
  children,
  onClick,
  active = false,
  disabled = false,
  className = "",
}: {
  label: string;
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`hub-icon-button ${className}`}
      aria-label={label}
      title={label}
      data-active={active}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}

export function BackButton({ lang, onClick, label }: { lang: HubLang; onClick: () => void; label?: string }) {
  return (
    <HubIconButton label={label || (lang === "ar" ? "رجوع" : "Back")} onClick={onClick}>
      {lang === "ar" ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
    </HubIconButton>
  );
}

export function HubSpinner({ label }: { label: string }) {
  return (
    <div className="hub-loading" role="status">
      <Loader2 size={19} className="animate-spin" />
      <span>{label}</span>
    </div>
  );
}

export function EmptySearch({ lang, query }: { lang: HubLang; query: string }) {
  return (
    <div className="hub-empty-state">
      <span className="hub-empty-icon"><Search size={22} /></span>
      <strong>{lang === "ar" ? "مفيش نتائج" : "No results"}</strong>
      <p>{lang === "ar" ? `جرّب كلمة تانية غير «${query}».` : `Try a different search than “${query}”.`}</p>
    </div>
  );
}

export function SelectionToggle({ selected, label }: { selected: boolean; label: string }) {
  return (
    <span className="hub-selection-toggle" data-selected={selected} aria-label={label} aria-hidden>
      {selected && <Check size={14} />}
    </span>
  );
}

export function FormFooter({
  lang,
  busy,
  disabled,
  submitLabel,
  onCancel,
}: {
  lang: HubLang;
  busy: boolean;
  disabled?: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="hub-form-footer">
      <button type="submit" className="hub-button hub-button-primary" disabled={busy || disabled}>
        {busy && <Loader2 size={16} className="animate-spin" />}
        {submitLabel}
      </button>
      <button type="button" className="hub-button hub-button-secondary" onClick={onCancel} disabled={busy}>
        {lang === "ar" ? "إلغاء" : "Cancel"}
      </button>
    </div>
  );
}

export function ColorSwatches({ value, onChange }: { value: AgentColor; onChange: (color: AgentColor) => void }) {
  const colors: AgentColor[] = ["aurora", "ocean", "ember", "mint", "sun", "rose", "mono"];
  return (
    <div className="hub-swatches" role="radiogroup" aria-label="Bot color">
      {colors.map((color) => (
        <button
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={color}
          className="hub-swatch"
          data-agent-color={color}
          data-selected={value === color}
          key={color}
          onClick={() => onChange(color)}
        >
          <span />
        </button>
      ))}
    </div>
  );
}

export function VoiceCaptureButton({
  lang,
  listening,
  onClick,
  waveform = false,
}: {
  lang: HubLang;
  listening: boolean;
  onClick: () => void;
  waveform?: boolean;
}) {
  const label = listening ? (lang === "ar" ? "وقّف الاستماع" : "Stop listening") : lang === "ar" ? "تحدث" : "Speak";
  return (
    <HubIconButton label={label} onClick={onClick} active={listening} className={waveform ? "hub-voice-button" : ""}>
      {waveform ? (
        <span className="hub-waveform" aria-hidden><i /><i /><i /><i /></span>
      ) : listening ? <X size={18} /> : <Mic size={18} />}
    </HubIconButton>
  );
}

export function CreateHint({ lang, onClick }: { lang: HubLang; onClick: () => void }) {
  return (
    <button type="button" className="hub-create-hint" onClick={onClick}>
      <span className="hub-create-hint-icon"><Plus size={18} /></span>
      <span>
        <strong>{lang === "ar" ? "عايز وكيل جديد؟" : "Need another agent?"}</strong>
        <small>{lang === "ar" ? "اطلبه من Ceyo أو اعمله بنفسك" : "Ask Ceyo or create it yourself"}</small>
      </span>
      <Bot size={17} />
    </button>
  );
}
