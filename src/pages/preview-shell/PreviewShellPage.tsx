import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { agentApi, type AgentInfo } from "@/lib/agentsky/client";
import { supabase } from "@/integrations/supabase/client";
import { getActiveSubscriptionPlan } from "@/lib/effectivePlan";
import { readSetting, saveSetting } from "@/pages/ceyo/settingsStorage";

/** Clean real app (Dec 26, 2026): one React UI, real Supabase/agentApi
 * data only. No iframe, no demo bots, no mock flash, no fake chat.
 * Anything without a real backend says so instead of simulating. */
export const ALLOWED_REAL_PATHS = ["/settings/plans", "/settings/gift-cards", "/settings/delete-account", "/auth"] as const;
export function isAllowedRealPath(path: unknown): path is string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.split("/").includes("..")) return false;
  try { const u = new URL(path, "https://ceyo.invalid"); return u.origin === "https://ceyo.invalid" && (ALLOWED_REAL_PATHS as readonly string[]).includes(u.pathname); }
  catch { return false; }
}
export function routineSchedule(when: string, now = new Date()): { intervalHours: number; nextRunAt: string } {
  const at = (h: number) => { const d = new Date(now); d.setHours(h, 0, 0, 0); if (d <= now) d.setDate(d.getDate() + 1); return d; };
  if (/every hour/i.test(when)) return { intervalHours: 1, nextRunAt: new Date(now.getTime() + 3600_000).toISOString() };
  if (/monday/i.test(when)) { const d = at(9); while (d.getDay() !== 1) d.setDate(d.getDate() + 1); return { intervalHours: 168, nextRunAt: d.toISOString() }; }
  if (/weekday/i.test(when)) { const d = at(9); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return { intervalHours: 24, nextRunAt: d.toISOString() }; }
  return { intervalHours: 24, nextRunAt: at(/6:00\s*PM/i.test(when) ? 18 : 9).toISOString() };
}
export const BOT_NAME_MAX_WORDS = 3;
export function botNameWords(name: unknown): string[] { return String(name ?? "").trim().split(/\s+/u).filter(Boolean); }
export function isValidBotName(name: unknown): boolean { const w = botNameWords(name); return w.length >= 1 && w.length <= 3 && !String(name ?? "").includes("…"); }
export function displayBotName(name: unknown): string { const w = botNameWords(name); return w.length > 3 ? `${w.slice(0, 3).join(" ")}…` : w.join(" "); }
export const BOT_NAME_TOO_LONG = "Bot name must be 3 words or fewer";
export const GROUP_NAME_TOO_LONG = "Group name must be 3 words or fewer";
export function shellMessagesFromEvents(events: Array<Record<string, unknown>>): Array<{ id: string; from: string; text: string; ts?: number }> {
  return events.flatMap((e) => {
    const ts = typeof e.at === "string" && Number.isFinite(Date.parse(e.at)) ? Date.parse(e.at) : undefined;
    const text = typeof e.text === "string" ? e.text : ((e.content as Array<{ text?: string }>) || []).map((c) => c.text || "").join("");
    if (!text) return [];
    if (e.type === "user.message") return [{ id: String(e.id), from: "user", text, ...(ts ? { ts } : {}) }];
    if (e.type === "agent.message" || e.type === "assistant.message") return [{ id: String(e.id), from: "bot", text, ...(ts ? { ts } : {}) }];
    return [];
  });
}

type Group = { id: string; name: string; coordinatorId: string; memberIds: string[] };
type Msg = { id: string; from: string; text: string; ts?: number };
type Screen = { name: "home" } | { name: "search" } | { name: "newBot" } | { name: "newGroup" }
  | { name: "chat"; botId: string; group?: boolean } | { name: "botProfile"; botId: string }
  | { name: "editBot"; botId: string } | { name: "settings" } | { name: "section"; id: string };

const APPS = [["gmail","Gmail","#ea4335"],["googlecalendar","Calendar","#4285f4"],["googledrive","Drive","#34a853"],
  ["whatsapp","WhatsApp","#25d366"],["telegram","Telegram","#229ed9"],["notion","Notion","#111111"],
  ["github","GitHub","#24292f"],["stripe","Stripe","#635bff"]] as const;
const PLANS = [
  { id: "plus", name: "Plus", intro: "$1 / $2 / $6", then: "$20", annual: "$199", egp: "350 EGP" },
  { id: "pro", name: "Pro", intro: "$5 / $10 / $18", then: "$60", annual: "$599", egp: "1,050 EGP" },
  { id: "ultra", name: "Ultra", intro: "$10 / $20 / $36", then: "$120", annual: "$999", egp: "2,100 EGP" }] as const;
const HUES: Record<string, number> = { aurora: 262, ocean: 210, ember: 16, mint: 150, sun: 42, rose: 330, mono: 0 };
const hueOf = (b?: AgentInfo) => HUES[b?.color || "aurora"] ?? 262;
const rel = (iso?: string) => { if (!iso) return ""; const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  return m < 1 ? "now" : m < 60 ? `${m}m` : m < 1440 ? `${Math.floor(m / 60)}h` : new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" }); };

function BotFace({ hue, size = 52 }: { hue: number; size?: number }) {
  const id = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current;
  return (<span className="cr-bot" aria-hidden="true"><svg width={size} height={size} viewBox="0 0 100 100">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor={`hsl(${hue} 90% 58%)`} /><stop offset="1" stopColor={`hsl(${(hue + 45) % 360} 95% 50%)`} /></linearGradient></defs>
    <path d="M50 6c24 0 42 18 42 42 0 26-19 46-42 46S8 74 8 48C8 24 26 6 50 6Z" fill={hue === 0 ? "#191919" : `url(#${id})`} />
    <g className="cr-eye"><path d="M28 48a7 7 0 0 1 14 0Z" fill="#fff" /><path d="M58 48a7 7 0 0 1 14 0Z" fill="#fff" /></g>
  </svg></span>);
}

const CSS = `
.cr{--bg:#fcfcfc;--ink:#111;--muted:#85858b;--line:#ececec;--soft:#f4f4f2;position:relative;width:min(430px,100vw);height:100dvh;margin:auto;background:var(--bg);color:var(--ink);overflow:hidden;display:flex;flex-direction:column;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
.cr *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}.cr button{font:inherit;cursor:pointer;border:0;background:none;color:inherit}
@media(min-width:500px){.cr{height:min(900px,96dvh);border-radius:42px;box-shadow:0 20px 70px rgba(0,0,0,.16);margin-top:2dvh}}
.cr-pad{padding:calc(16px + env(safe-area-inset-top)) 24px calc(22px + env(safe-area-inset-bottom));overflow-y:auto;flex:1;scrollbar-width:none}
.cr h1{font-size:27px;line-height:1.16;letter-spacing:-.03em;font-weight:650;margin:18px 0 0}.cr .sub{color:var(--muted);font-size:15.5px;line-height:1.5;margin:10px 0 0}
.cr-top{display:flex;align-items:center;justify-content:space-between;min-height:52px}
.cr-circle{width:46px;height:46px;border-radius:50%;background:#fff;box-shadow:0 8px 28px rgba(0,0,0,.09);display:grid;place-items:center;font-size:22px;flex:none}
.cr-row{display:flex;align-items:center;gap:14px;width:100%;text-align:left;padding:15px 4px;border-bottom:1px solid var(--line)}
.cr-row:active{background:var(--soft)}.cr-grow{flex:1;min-width:0}.cr-row b{font-size:16.5px;font-weight:600;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-row small{color:var(--muted);font-size:13.5px;display:block;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cr-chev{color:#c6c6c6;font-size:20px}.cr-time{color:#b5b5b5;font-size:12px;align-self:flex-start;padding-top:4px}
.cr-section{font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:28px 0 6px}
.cr-cta{width:100%;height:58px;border-radius:999px;background:#191919;color:#fff;font-size:17px;font-weight:600;margin-top:24px}
.cr-cta:disabled{background:#bdbdbd}.cr-text{display:block;margin:14px auto 0;color:#777;font-size:16px;padding:8px 14px}
.cr-field{margin-top:22px}.cr-field label{font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.cr-field input,.cr-field textarea{width:100%;margin-top:9px;border:1.5px solid var(--line);border-radius:16px;padding:16px;font-size:16.5px;background:#fff;outline:none;resize:none;font-family:inherit}
.cr-field input:focus,.cr-field textarea:focus{border-color:#191919}.cr-hint{color:var(--muted);font-size:13.5px;margin-top:9px}.cr-hint.err{color:#d92d20}
.cr-search{display:flex;align-items:center;gap:10px;background:var(--soft);border-radius:999px;padding:0 18px;height:52px;margin-top:14px}
.cr-search input{flex:1;border:0;background:none;outline:none;font-size:16.5px;min-width:0;font-family:inherit}
.cr-chips{display:flex;gap:8px;margin-top:16px}.cr-chip{padding:9px 16px;border-radius:999px;background:var(--soft);font-size:14.5px;font-weight:550}.cr-chip.on{background:#191919;color:#fff}
.cr-swWrap{display:grid;place-items:center;width:56px;height:44px;flex:none}
.cr-sw{width:49px;height:30px;border-radius:999px;background:#e3e3e0;position:relative;transition:background .25s;padding:0}
.cr-sw i{position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.18);transition:transform .25s}
.cr-sw[aria-checked="true"]{background:#191919}.cr-sw[aria-checked="true"] i{transform:translateX(19px)}
.cr-bot{display:inline-grid;place-items:center;flex:none}.cr-bot svg{overflow:visible;animation:crbob 3.2s ease-in-out infinite}
@keyframes crbob{0%,100%{transform:translateY(0) rotate(-1deg)}50%{transform:translateY(-4px) rotate(1.5deg)}}
.cr-eye{transform-origin:center;animation:crblink 4.4s infinite}@keyframes crblink{0%,92%,100%{transform:scaleY(1)}95%{transform:scaleY(.08)}}
.cr-chatHead{display:flex;align-items:center;gap:12px;padding:calc(12px + env(safe-area-inset-top)) 18px 12px;border-bottom:1px solid var(--line);background:var(--bg)}
.cr-chatHead b{font-size:17px;display:block}.cr-chatHead small{color:var(--muted);font-size:13px}
.cr-msgs{flex:1;overflow-y:auto;padding:20px 18px 12px;display:flex;flex-direction:column;gap:10px;scrollbar-width:none}
.cr-msg{max-width:76%;padding:8px 12px;border-radius:19px;font-size:14px;line-height:1.45;word-wrap:break-word;white-space:pre-wrap}
.cr-msg.me{align-self:flex-end;background:#191919;color:#fff;border-bottom-right-radius:6px}
.cr-msg.botM{align-self:flex-start;background:var(--soft);border-bottom-left-radius:6px}
.cr-typing{display:flex;gap:4px;padding:13px 14px;background:var(--soft);border-radius:19px;border-bottom-left-radius:6px;align-self:flex-start}
.cr-typing i{width:6px;height:6px;border-radius:50%;background:#aaa;animation:crtp 1s infinite}.cr-typing i:nth-child(2){animation-delay:.15s}.cr-typing i:nth-child(3){animation-delay:.3s}
@keyframes crtp{0%,100%{opacity:.3}50%{opacity:1;transform:translateY(-3px)}}
.cr-composer{display:flex;align-items:flex-end;gap:9px;padding:10px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--bg)}
.cr-composer textarea{flex:1;border:1.5px solid var(--line);border-radius:24px;padding:13px 17px;font-size:15.5px;outline:none;resize:none;max-height:120px;background:#fff;font-family:inherit}
.cr-send{width:48px;height:48px;border-radius:50%;background:#191919;color:#fff;font-size:20px;display:grid;place-items:center;flex:none}.cr-send:disabled{background:#d8d8d8}
.cr-nav{display:flex;justify-content:space-around;padding:10px 8px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--bg)}
.cr-nav button{display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11.5px;color:var(--muted);padding:6px 14px;border-radius:14px;font-weight:550;min-height:44px}
.cr-nav button .ic{font-size:21px;line-height:1}.cr-nav button.on{color:#191919}
.cr-plan{border:1.5px solid var(--line);border-radius:22px;padding:20px;margin-top:14px;width:100%;text-align:left;background:#fff}.cr-plan.on{border-color:#191919}
.cr-plan .pname{font-size:17px;font-weight:700;display:flex;justify-content:space-between;align-items:center}
.cr-badge{background:linear-gradient(90deg,#ff4d1c,#ff8a00);color:#fff;font-size:11.5px;font-weight:700;padding:4px 10px;border-radius:999px}
.cr-plan .price{font-size:15px;color:var(--muted);margin-top:8px;line-height:1.55}.cr-plan .price b{color:var(--ink);font-size:19px}
.cr-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:18px}
.cr-app{border:1.5px solid var(--line);border-radius:20px;padding:18px;text-align:left;background:#fff}.cr-app.on{border-color:#191919}
.cr-app b{display:block;font-size:16px;margin-top:10px}.cr-app small{color:var(--muted);font-size:13px}
.cr-appIc{width:42px;height:42px;border-radius:13px;display:grid;place-items:center;font-size:19px;font-weight:800;color:#fff}
.cr-empty{text-align:center;color:var(--muted);padding:52px 28px;font-size:15.5px;line-height:1.6}
.cr-toast{position:absolute;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translate(-50%,16px);background:#191919;color:#fff;padding:13px 20px;border-radius:999px;font-size:14.5px;font-weight:550;opacity:0;pointer-events:none;transition:.3s;z-index:50;max-width:88%;text-align:center}
.cr-toast.show{opacity:1;transform:translate(-50%,0)}
.cr-sel{width:26px;height:26px;border-radius:50%;border:2px solid #ddd;display:grid;place-items:center;color:#fff;font-size:14px;flex:none}.cr-sel.on{background:#191919;border-color:#191919}
.cr-danger{color:#d92d20!important}.cr-loading{display:grid;place-items:center;flex:1;color:var(--muted);font-size:16px}
@media(prefers-reduced-motion:reduce){.cr *{animation:none!important;transition:none!important}}
`;

export default function PreviewShellPage({ initialScreen = "home" }: { initialScreen?: string }) {
  const navigate = useNavigate();
  const initial: Screen = useMemo(() => initialScreen === "home" ? { name: "home" }
    : ["accountSettings", "settings"].includes(initialScreen) ? { name: "settings" }
    : { name: "section", id: initialScreen }, [initialScreen]);
  const [stack, setStack] = useState<Screen[]>([initial]);
  const screen = stack[stack.length - 1];
  const push = (s: Screen) => setStack((v) => [...v, s]);
  const back = useCallback(() => setStack((v) => v.length > 1 ? v.slice(0, -1) : v), []);
  const [toast, setToast] = useState("");
  const toastTimer = useRef<number | undefined>(undefined);
  const say = useCallback((t: string) => { setToast(t); window.clearTimeout(toastTimer.current); toastTimer.current = window.setTimeout(() => setToast(""), 3200); }, []);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [language, setLanguage] = useState("en");
  const [bots, setBots] = useState<AgentInfo[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [plan, setPlan] = useState("free");
  const [lastByBot, setLastByBot] = useState<Record<string, { text: string; at: string }>>({});
  const [connected, setConnected] = useState<Record<string, boolean>>({});
  const [memories, setMemories] = useState<Array<{ id: string; content: string }>>([]);
  const [earn, setEarn] = useState<{ code?: string; signups: number; paid: number; earned: number }>({ signups: 0, paid: 0, earned: 0 });

  const load = useCallback(async () => {
    setError("");
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) { navigate("/welcome"); return; }
      setUserId(data.user.id); setEmail(data.user.email || "");
      const [{ agents }, gr, prof, active, sessionsRes] = await Promise.all([
        agentApi.bootstrap(), agentApi.groups().catch(() => []),
        supabase.from("profiles").select("display_name,language").eq("id", data.user.id).maybeSingle(),
        getActiveSubscriptionPlan(data.user.id).catch(() => null),
        agentApi.sessions().catch(() => ({ sessions: [] as any[] })),
      ]);
      setBots(agents); setGroups(gr as Group[]);
      setDisplayName((prof.data as any)?.display_name || "");
      setLanguage((prof.data as any)?.language || "en");
      setPlan(active?.plan || "free");
      const convBot = new Map<string, string>(sessionsRes.sessions.map((s: any) => [s.id, s.groupId || s.agentId] as [string, string]));
      const { data: msgs } = await (supabase as any).from("messages").select("conversation_id,content,created_at")
        .eq("user_id", data.user.id).order("created_at", { ascending: false }).limit(120);
      const last: Record<string, { text: string; at: string }> = {};
      for (const m of msgs || []) { const botId = convBot.get(m.conversation_id);
        if (botId && !last[botId] && m.content) last[botId] = { text: String(m.content).slice(0, 90), at: m.created_at }; }
      setLastByBot(last);
    } catch (e: any) { setError(e?.message || "Could not load your account. Check your connection and retry."); }
    finally { setLoading(false); }
  }, [navigate]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") back(); };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [back]);

  const loadExtras = useCallback(async () => {
    if (!userId) return;
    try { const { integrationAccounts } = await import("@/lib/ceyo/integrations.functions");
      const accts: any = await (integrationAccounts as any)({ data: {} });
      const map: Record<string, boolean> = {};
      for (const a of accts?.accounts || []) { if (a.status && a.status !== "ACTIVE") continue; const k = String(a.app || a.toolkit || a.slug || a.name || "").toLowerCase().replace(/[\s_-]/g, ""); if (k) map[k] = true; }
      setConnected(map);
    } catch { /* honest empty */ }
    try { const { data } = await supabase.from("agent_memories").select("id,content").eq("user_id", userId)
      .order("created_at", { ascending: false }).limit(100); setMemories((data || []) as any);
    } catch { /* honest empty */ }
    try { const { data: s } = await (supabase as any).rpc("my_referral_summary");
      if (s && typeof s.signups === "number") setEarn({ signups: s.signups, paid: s.paid || 0,
        code: typeof s.code === "string" ? s.code : undefined,
        earned: Array.isArray(s.earnings) ? s.earnings.reduce((n: number, e: any) => n + (Number(e?.share) || 0), 0) : 0 });
    } catch { /* honest zero */ }
  }, [userId]);
  useEffect(() => { void loadExtras(); }, [loadExtras]);

  const botById = (id: string) => bots.find((b) => b.id === id);
  const nameOf = (id: string, group?: boolean) => displayBotName(group ? groups.find((g) => g.id === id)?.name : botById(id)?.name) || "Bot";

  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [typing, setTyping] = useState(false);
  const sessionRef = useRef("");
  const msgsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { msgsRef.current?.scrollTo({ top: msgsRef.current.scrollHeight }); }, [msgs, typing]);

  const openChat = async (botId: string, group = false) => {
    push({ name: "chat", botId, group }); setMsgs([]); setChatLoading(true);
    try {
      let sessionId = "";
      if (group) {
        const { sessions } = await agentApi.sessions();
        sessionId = sessions.find((s: any) => s.groupId === botId)?.id || "";
        if (!sessionId) {
          const g = groups.find((x) => x.id === botId);
          const { data, error } = await (supabase as any).from("conversations")
            .insert({ user_id: userId, group_id: botId, bot_id: g?.coordinatorId, title: g?.name || "Group" }).select("id").single();
          if (error) throw error;
          sessionId = data.id;
        }
      } else sessionId = (await agentApi.openBotThread(botId)).session.id;
      sessionRef.current = sessionId;
      const { events } = await agentApi.events(sessionId, { botIdHint: group ? undefined : botId });
      setMsgs(shellMessagesFromEvents(events as any));
    } catch (e: any) { say(e?.message || "Could not open this chat"); }
    finally { setChatLoading(false); }
  };

  const send = async (text: string) => {
    const sessionId = sessionRef.current;
    if (!sessionId || !text.trim()) return;
    const optimistic: Msg = { id: crypto.randomUUID(), from: "user", text: text.trim(), ts: Date.now() };
    setMsgs((v) => [...v, optimistic]); setTyping(true);
    try {
      await agentApi.send(sessionId, text.trim());
      const botId = screen.name === "chat" && !screen.group ? screen.botId : undefined;
      const deadline = Date.now() + 120_000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 2000));
        const { events } = await agentApi.events(sessionId, { botIdHint: botId });
        const fresh = shellMessagesFromEvents(events as any);
        if (fresh.some((m) => m.from === "bot" && (m.ts || 0) >= (optimistic.ts || 0) - 5000)) { setMsgs(fresh); break; }
      }
      void load();
    } catch (e: any) { say(e?.message || "Send failed. Try again."); }
    finally { setTyping(false); }
  };

  const Nav = ({ active }: { active: string }) => (
    <nav className="cr-nav" aria-label="Main">
      <button className={active === "home" ? "on" : ""} onClick={() => setStack([{ name: "home" }])}><span className="ic">⌂</span>Home</button>
      <button className={active === "search" ? "on" : ""} onClick={() => setStack([{ name: "home" }, { name: "search" }])}><span className="ic">⌕</span>Search</button>
      <button onClick={() => push({ name: "newBot" })}><span className="ic">＋</span>New</button>
      <button className={active === "settings" ? "on" : ""} onClick={() => setStack([{ name: "home" }, { name: "settings" }])}><span className="ic">⚙</span>Settings</button>
    </nav>);
  const Head = ({ title, sub }: { title: string; sub?: string }) => (<>
    <div className="cr-top"><button className="cr-circle" aria-label="Back" onClick={back}>‹</button><span /></div>
    <h1>{title}</h1>{sub ? <p className="sub">{sub}</p> : null}</>);
  const Switch = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) => (
    <span className="cr-swWrap"><button className="cr-sw" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}><i /></button></span>);

  if (loading) return <div className="cr"><style>{CSS}</style><div className="cr-loading">Loading your crew…</div></div>;
  if (error) return (<div className="cr"><style>{CSS}</style><div className="cr-pad">
    <h1>Could not load</h1><p className="sub">{error}</p>
    <button className="cr-cta" onClick={() => { setLoading(true); void load(); }}>Retry</button></div></div>);

  let body: React.ReactNode = null;
  if (screen.name === "home") {
    body = (<>
      <div className="cr-pad">
        <div className="cr-top"><span style={{ fontWeight: 800, fontSize: 20 }}>Ceyo</span>
          <button className="cr-circle" aria-label="New bot" onClick={() => push({ name: "newBot" })}>＋</button></div>
        <h1>Your crew</h1>
        <button className="cr-search" style={{ width: "100%" }} onClick={() => push({ name: "search" })}>
          <span aria-hidden="true">⌕</span><span style={{ color: "var(--muted)" }}>Search bots and messages</span></button>
        {bots.length === 0 && groups.length === 0 ? (
          <div className="cr-empty">No bots yet.<br />Create your first bot and it will work for you here.
            <button className="cr-cta" onClick={() => push({ name: "newBot" })}>Create a bot</button></div>
        ) : (<div style={{ marginTop: 14 }}>
          {bots.map((b) => (
            <button key={b.id} className="cr-row" onClick={() => void openChat(b.id)}>
              <BotFace hue={hueOf(b)} />
              <span className="cr-grow"><b>{displayBotName(b.name)}</b><small>{lastByBot[b.id]?.text || b.description || "Tap to chat"}</small></span>
              <span className="cr-time">{rel(lastByBot[b.id]?.at)}</span></button>))}
          {groups.map((g) => (
            <button key={g.id} className="cr-row" onClick={() => void openChat(g.id, true)}>
              <BotFace hue={hueOf(botById(g.coordinatorId))} />
              <span className="cr-grow"><b>{displayBotName(g.name)}</b><small>{lastByBot[g.id]?.text || `${g.memberIds.length} bots working together`}</small></span>
              <span className="cr-time">{rel(lastByBot[g.id]?.at)}</span></button>))}
        </div>)}
      </div><Nav active="home" /></>);
  } else if (screen.name === "search") {
    body = <SearchScreen bots={bots} groups={groups} userId={userId} back={back} openChat={(id: string, g?: boolean) => void openChat(id, g)} />;
  } else if (screen.name === "newBot" || screen.name === "editBot") {
    const editing = screen.name === "editBot" ? botById(screen.botId) : undefined;
    body = <BotForm key={editing?.id || "new"} editing={editing} back={back} say={say}
      onGroup={() => push({ name: "newGroup" })} onSaved={async () => { await load(); back(); }} />;
  } else if (screen.name === "newGroup") {
    body = <GroupForm bots={bots} back={back} say={say} onSaved={async () => { await load(); back(); }} />;
  } else if (screen.name === "chat") {
    body = <ChatScreen title={nameOf(screen.botId, screen.group)}
      sub={screen.group ? "Group · bots reply together" : (botById(screen.botId)?.description || "Your bot")}
      hue={hueOf(botById(screen.group ? groups.find((g) => g.id === screen.botId)?.coordinatorId || "" : screen.botId))}
      msgs={msgs} loading={chatLoading} typing={typing} msgsRef={msgsRef} back={back}
      onProfile={() => { if (!screen.group) push({ name: "botProfile", botId: screen.botId }); }}
      onSend={(t: string) => void send(t)} say={say} />;
  } else if (screen.name === "botProfile") {
    const b = botById(screen.botId);
    body = (<div className="cr-pad">
      <Head title={displayBotName(b?.name) || "Bot"} sub={b?.description || undefined} />
      <div style={{ display: "grid", placeItems: "center", margin: "26px 0 6px" }}><BotFace hue={hueOf(b)} size={110} /></div>
      <button className="cr-row" onClick={() => push({ name: "editBot", botId: screen.botId })}>
        <span className="cr-grow"><b>Edit bot</b><small>Name and role</small></span><span className="cr-chev">›</span></button>
      <button className="cr-row" onClick={async () => { try { await agentApi.makePrimary(screen.botId); say("Main bot updated"); void load(); } catch (e: any) { say(e?.message || "Could not update"); } }}>
        <span className="cr-grow"><b>Make main bot</b><small>{b?.isDefault ? "This is your main bot" : "Use as your primary bot"}</small></span><span className="cr-chev">›</span></button>
      <button className="cr-row" onClick={() => push({ name: "section", id: "importMemory" })}>
        <span className="cr-grow"><b>Memory</b><small>What your bots remember</small></span><span className="cr-chev">›</span></button>
      <button className="cr-row" onClick={() => push({ name: "section", id: "connect" })}>
        <span className="cr-grow"><b>Connected apps</b><small>Apps this bot can use</small></span><span className="cr-chev">›</span></button>
      <div className="cr-section">Danger</div>
      <button className="cr-row" onClick={async () => {
        if (!window.confirm(`Delete ${displayBotName(b?.name)}?`)) return;
        try { await agentApi.deleteAgent(screen.botId); say("Bot deleted"); await load(); setStack([{ name: "home" }]); }
        catch (e: any) { say(e?.message || "Delete failed"); }
      }}><span className="cr-grow"><b className="cr-danger">Delete bot</b></span></button>
    </div>);
  } else if (screen.name === "settings") {
    const row = (label: string, sub: string, id: string) => (
      <button key={id} className="cr-row" onClick={() => push({ name: "section", id })}>
        <span className="cr-grow"><b>{label}</b><small>{sub}</small></span><span className="cr-chev">›</span></button>);
    body = (<>
      <div className="cr-pad">
        <div className="cr-top"><button className="cr-circle" aria-label="Back" onClick={back}>‹</button><span /></div>
        <h1>Settings</h1>
        <button className="cr-row" style={{ marginTop: 16 }} onClick={() => push({ name: "section", id: "profile" })}>
          <BotFace hue={16} /><span className="cr-grow"><b>{displayName || "Your profile"}</b><small>{email}</small></span><span className="cr-chev">›</span></button>
        <div className="cr-section">Plan</div>
        {row("Subscription", plan === "free" ? "Free to start, no card" : `${plan} plan active`, "plans")}
        {row("Earn", "Invite friends, earn 50%", "earn")}
        {row("Gift cards", "Buy or redeem", "gift")}
        <div className="cr-section">Bot</div>
        {row("Connected apps", `${Object.keys(connected).length} connected`, "connect")}
        {row("Memory", `${memories.length} saved`, "importMemory")}
        {row("Routines", "Scheduled work", "routines")}
        <div className="cr-section">Preferences</div>
        {row("Appearance", readSetting("ceyo_theme") || "System", "appearance")}
        {row("Language", language === "ar" ? "العربية" : language === "hi" ? "हिन्दी" : "English", "language")}
        {row("Notifications", "Alerts and haptics", "notif")}
        <div className="cr-section">Account</div>
        {row("Devices", "Signed-in devices", "devices")}
        {row("Privacy", "Your data stays yours", "dataSharing")}
        <button className="cr-row" onClick={async () => { await supabase.auth.signOut(); navigate("/welcome"); }}>
          <span className="cr-grow"><b>Sign out</b></span></button>
        <button className="cr-row" onClick={() => navigate("/settings/delete-account")}>
          <span className="cr-grow"><b className="cr-danger">Delete account</b></span></button>
      </div><Nav active="settings" /></>);
  } else {
    body = <Section id={screen.id} back={back} say={say} navigate={navigate} email={email}
      displayName={displayName} setDisplayName={setDisplayName} language={language} setLanguage={setLanguage}
      userId={userId} plan={plan} connected={connected} reloadExtras={loadExtras}
      memories={memories} setMemories={setMemories} earn={earn} Switch={Switch} Head={Head} />;
  }

  return (<div className="cr"><style>{CSS}</style>{body}
    <div className={`cr-toast${toast ? " show" : ""}`} role="status">{toast}</div></div>);
}

function SearchScreen({ bots, groups, userId, back, openChat }: any) {
  const [q, setQ] = useState(""); const [tab, setTab] = useState("All");
  const [found, setFound] = useState<Array<any>>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return; }
    const t = setTimeout(async () => {
      const { data } = await (supabase as any).from("messages").select("id,content,conversation_id,created_at")
        .eq("user_id", userId).ilike("content", `%${q.trim()}%`).order("created_at", { ascending: false }).limit(50);
      setFound(data || []);
    }, 300);
    return () => clearTimeout(t);
  }, [q, userId]);
  const botHits = bots.filter((b: AgentInfo) => b.name.toLowerCase().includes(q.toLowerCase()));
  const groupHits = groups.filter((g: Group) => g.name.toLowerCase().includes(q.toLowerCase()));
  return (<div className="cr-pad">
    <div className="cr-top"><button className="cr-circle" aria-label="Back" onClick={back}>‹</button><span /></div>
    <h1>Search</h1>
    <div className="cr-search"><span aria-hidden="true">⌕</span>
      <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search bots and messages" aria-label="Search" />
      {q ? <button aria-label="Clear" onClick={() => setQ("")}>✕</button> : null}</div>
    <div className="cr-chips">{["All", "Bots", "Messages"].map((t) => (
      <button key={t} className={`cr-chip${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>{t}</button>))}</div>
    <div style={{ marginTop: 12 }}>
      {tab !== "Messages" && botHits.map((b: AgentInfo) => (
        <button key={b.id} className="cr-row" onClick={() => openChat(b.id)}>
          <BotFace hue={hueOf(b)} size={44} /><span className="cr-grow"><b>{displayBotName(b.name)}</b><small>{b.description || "Bot"}</small></span></button>))}
      {tab !== "Messages" && groupHits.map((g: Group) => (
        <button key={g.id} className="cr-row" onClick={() => openChat(g.id, true)}>
          <BotFace hue={262} size={44} /><span className="cr-grow"><b>{displayBotName(g.name)}</b><small>Group</small></span></button>))}
      {tab !== "Bots" && found.map((m) => (
        <div key={m.id} className="cr-row"><span className="cr-grow"><b style={{ whiteSpace: "normal" }}>{String(m.content).slice(0, 120)}</b>
          <small>{new Date(m.created_at).toLocaleString()}</small></span></div>))}
      {q.trim().length >= 2 && botHits.length === 0 && groupHits.length === 0 && found.length === 0
        ? <div className="cr-empty">Nothing found for “{q}”.</div> : null}
    </div></div>);
}

function BotForm({ editing, back, say, onGroup, onSaved }: any) {
  const [name, setName] = useState(editing?.name || "");
  const [role, setRole] = useState(editing?.description || "");
  const [busy, setBusy] = useState(false);
  const valid = isValidBotName(name);
  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    try {
      if (editing) await agentApi.updateAgent(editing.id, { name: name.trim(), description: role.trim(), prompt: editing.prompt || role.trim(), color: editing.color });
      else await agentApi.createAgent({ name: name.trim(), description: role.trim(), prompt: role.trim(), color: "ember" });
      say(editing ? "Bot saved" : "Bot created"); await onSaved();
    } catch (e: any) { say(e?.message || "Could not save this bot"); }
    finally { setBusy(false); }
  };
  return (<div className="cr-pad">
    <div className="cr-top"><button className="cr-circle" aria-label="Back" onClick={back}>‹</button><span /></div>
    <h1>{editing ? "Edit bot" : "New bot"}</h1><p className="sub">Give it a short name and one clear job.</p>
    <div className="cr-field"><label htmlFor="bn">Name · {botNameWords(name).length}/3 words</label>
      <input id="bn" value={name} onChange={(e) => setName(e.target.value)} placeholder="My Friend" maxLength={60} />
      {name && !valid ? <p className="cr-hint err">{BOT_NAME_TOO_LONG}</p> : null}</div>
    <div className="cr-field"><label htmlFor="br">Role</label>
      <textarea id="br" rows={4} value={role} onChange={(e) => setRole(e.target.value)} placeholder="What should this bot do for you?" /></div>
    <button className="cr-cta" disabled={!valid || busy} onClick={() => void save()}>{busy ? "Saving…" : editing ? "Save" : "Create bot"}</button>
    {!editing ? <button className="cr-text" onClick={onGroup}>Create a group instead</button> : null}
  </div>);
}

function GroupForm({ bots, back, say, onSaved }: any) {
  const [name, setName] = useState(""); const [picked, setPicked] = useState<string[]>([]); const [busy, setBusy] = useState(false);
  const valid = isValidBotName(name) && picked.length >= 2;
  return (<div className="cr-pad">
    <div className="cr-top"><button className="cr-circle" aria-label="Back" onClick={back}>‹</button><span /></div>
    <h1>New group</h1><p className="sub">Pick at least two bots. They reply together in one chat.</p>
    <div className="cr-field"><label htmlFor="gn">Group name · {botNameWords(name).length}/3 words</label>
      <input id="gn" value={name} onChange={(e) => setName(e.target.value)} placeholder="Dream Team" maxLength={60} />
      {name && !isValidBotName(name) ? <p className="cr-hint err">{GROUP_NAME_TOO_LONG}</p> : null}</div>
    <div style={{ marginTop: 16 }}>
      {bots.map((b: AgentInfo) => { const on = picked.includes(b.id); return (
        <button key={b.id} className="cr-row" aria-pressed={on}
          onClick={() => setPicked((v) => on ? v.filter((x) => x !== b.id) : [...v, b.id])}>
          <BotFace hue={HUES[b.color] ?? 262} size={44} />
          <span className="cr-grow"><b>{displayBotName(b.name)}</b><small>{b.description || "Bot"}</small></span>
          <span className={`cr-sel${on ? " on" : ""}`}>{on ? "✓" : ""}</span></button>); })}
      {bots.length < 2 ? <div className="cr-empty">Create at least two bots first.</div> : null}
    </div>
    {picked.length === 1 ? <p className="cr-hint">Pick one more bot to continue.</p> : null}
    <button className="cr-cta" disabled={!valid || busy} onClick={async () => {
      setBusy(true);
      try { await agentApi.saveGroup({ name: name.trim(), coordinatorId: picked[0], memberIds: picked, category: "" });
        say("Group created"); await onSaved(); }
      catch (e: any) { say(e?.message || "Could not create this group"); }
      finally { setBusy(false); }
    }}>{busy ? "Creating…" : "Create group"}</button>
  </div>);
}

function ChatScreen({ title, sub, hue, msgs, loading, typing, msgsRef, back, onProfile, onSend, say }: any) {
  const [text, setText] = useState("");
  const submit = () => { if (!text.trim()) return; onSend(text); setText(""); };
  return (<>
    <div className="cr-chatHead">
      <button className="cr-circle" aria-label="Back" onClick={back}>‹</button>
      <button style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", flex: 1, minWidth: 0 }} onClick={onProfile}>
        <BotFace hue={hue} size={44} /><span style={{ minWidth: 0 }}><b>{title}</b><small>{sub}</small></span></button>
    </div>
    <div className="cr-msgs" ref={msgsRef}>
      {loading ? <div className="cr-empty">Loading chat…</div>
        : msgs.length === 0 ? <div className="cr-empty">Say hello — your bot replies here and the chat is saved.</div>
        : msgs.map((m: Msg) => <div key={m.id} className={`cr-msg ${m.from === "user" ? "me" : "botM"}`}>{m.text}</div>)}
      {typing ? <div className="cr-typing" aria-label="Bot is typing"><i /><i /><i /></div> : null}
    </div>
    <div className="cr-composer">
      <button className="cr-circle" aria-label="Attach" onClick={() => say("Attachments are not available yet — paste a link in your message.")}>＋</button>
      <textarea value={text} rows={1} placeholder="Message" aria-label="Message"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }} />
      <button className="cr-send" aria-label="Send" disabled={!text.trim()} onClick={submit}>↑</button>
    </div></>);
}

function Section(p: any) {
  const { id, back, say, navigate, Head, Switch } = p;
  const [yearly, setYearly] = useState(false);
  const [name, setName] = useState(p.displayName || "");
  const [notif, setNotif] = useState(readSetting("ceyo_notif") === "on");
  const [haptics, setHaptics] = useState(readSetting("ceyo_haptics") !== "off");
  const [theme, setTheme] = useState(readSetting("ceyo_theme") || "System");
  const [routines, setRoutines] = useState<Array<any>>([]);
  useEffect(() => {
    if (id !== "routines") return;
    void (async () => { const { data } = await supabase.from("agent_routines")
      .select("id,title,goal,active,interval_hours,next_run_at").eq("user_id", p.userId)
      .order("created_at", { ascending: false }).limit(50); setRoutines(data || []); })();
  }, [id, p.userId]);

  if (["plans","subscription","usage","manageUsage","autoTopup"].includes(id)) return (
    <div className="cr-pad"><Head title="Subscription" sub="Free to start, no card. Intro prices for the first 3 months." />
      <div className="cr-row"><span className="cr-grow"><b>Yearly</b><small>Pay once a year</small></span>
        <Switch on={yearly} onChange={setYearly} label="Yearly billing" /></div>
      {PLANS.map((plan) => (
        <button key={plan.id} className={`cr-plan${p.plan === plan.id ? " on" : ""}`} onClick={() => navigate("/settings/plans?real=1")}>
          <span className="pname">{plan.name}{p.plan === plan.id ? <span className="cr-badge">Current</span> : null}</span>
          <span className="price" style={{ display: "block" }}>
            {yearly ? <><b>{plan.annual}</b> / year</> : <><b>{plan.intro}</b> first 3 months, then <b>{plan.then}</b>/month</>}
            <br />Egypt from month four: {plan.egp}/month · Vodafone Cash available</span></button>))}
      <p className="cr-hint">Tap a plan to open secure checkout. Your plan only changes after payment is confirmed.</p></div>);
  if (id === "gift") return (
    <div className="cr-pad"><Head title="Gift cards" sub="Buy a gift card or redeem one you received." />
      <button className="cr-cta" onClick={() => navigate("/settings/gift-cards?real=1")}>Open gift cards</button></div>);
  if (id === "earn" || id === "freeSub") {
    const link = p.earn.code ? `https://ceyo.si/auth?mode=signup&ref=${p.earn.code}` : "";
    return (<div className="cr-pad"><Head title="Earn" sub="Invite friends. You earn 50% of what they pay, and 5 signups give you a free Plus month." />
      <div className="cr-row"><span className="cr-grow"><b>{p.earn.signups} signups</b><small>{p.earn.paid} paying · earned {p.earn.earned}</small></span></div>
      {link ? <><div className="cr-field"><label>Your invite link</label><input readOnly value={link} /></div>
        <button className="cr-cta" onClick={async () => { try { await navigator.clipboard.writeText(link); say("Link copied"); } catch { say("Copy failed — long-press the link"); } }}>Copy link</button></>
        : <p className="cr-hint">Your invite link is not ready yet. Check back after your first chat.</p>}</div>);
  }
  if (id === "connect" || id === "appDetail") return (
    <div className="cr-pad"><Head title="Connected apps" sub="Connect an app once; your bots ask before using it." />
      <div className="cr-grid">{APPS.map(([slug, label, color]) => { const on = !!p.connected[slug]; return (
        <button key={slug} className={`cr-app${on ? " on" : ""}`} onClick={async () => {
          try {
            if (on) {
              const { integrationAccounts, integrationDisconnect } = await import("@/lib/ceyo/integrations.functions");
              const accts: any = await (integrationAccounts as any)({ data: {} });
              const acct = (accts?.accounts || []).find((a: any) => String(a.app || a.toolkit || a.slug || a.name || "").toLowerCase().replace(/[\s_-]/g, "") === slug);
              if (!acct?.id) { say("No connected account found"); return; }
              await (integrationDisconnect as any)({ data: { accountId: String(acct.id) } });
              say(`${label} disconnected`); void p.reloadExtras();
            } else {
              const { integrationConnect } = await import("@/lib/ceyo/integrations.functions");
              const r: any = await (integrationConnect as any)({ data: { app: slug } });
              if (r?.url) window.location.assign(r.url); else say(`${label} cannot be connected here yet`);
            }
          } catch (e: any) { say(e?.message || "Connection failed"); }
        }}><span className="cr-appIc" style={{ background: color }}>{label[0]}</span>
          <b>{label}</b><small>{on ? "Connected · tap to disconnect" : "Tap to connect"}</small></button>); })}
      </div></div>);
  if (id === "importMemory" || id === "memory") return (
    <div className="cr-pad"><Head title="Memory" sub="Saved by your bots from real chats. Delete anything here." />
      {p.memories.length === 0 ? <div className="cr-empty">Nothing saved yet.</div>
        : p.memories.map((m: any) => (
          <div key={m.id} className="cr-row"><span className="cr-grow"><b style={{ whiteSpace: "normal", fontWeight: 500 }}>{m.content}</b></span>
            <button aria-label="Delete memory" onClick={async () => {
              const { error } = await supabase.from("agent_memories").delete().eq("id", m.id).eq("user_id", p.userId);
              if (error) say("Delete failed"); else { p.setMemories(p.memories.filter((x: any) => x.id !== m.id)); say("Deleted"); }
            }}>✕</button></div>))}</div>);
  if (id === "routines") return (
    <div className="cr-pad"><Head title="Routines" sub="Scheduled work your bots run for you." />
      {routines.length === 0 ? <div className="cr-empty">No routines yet. Ask a bot in chat to do something every day.</div>
        : routines.map((r) => (
          <div key={r.id} className="cr-row"><span className="cr-grow"><b>{r.title || r.goal || "Routine"}</b>
            <small>{r.active ? "On" : "Off"}{r.next_run_at ? ` · next ${new Date(r.next_run_at).toLocaleString()}` : ""}</small></span>
            <Switch label={`Routine ${r.title || ""}`} on={!!r.active} onChange={async (v: boolean) => {
              const { error } = await supabase.from("agent_routines").update({ active: v } as never).eq("id", r.id).eq("user_id", p.userId);
              if (error) say("Could not update routine"); else setRoutines(routines.map((x) => x.id === r.id ? { ...x, active: v } : x));
            }} /></div>))}</div>);
  if (id === "profile" || id === "accountSettings") return (
    <div className="cr-pad"><Head title="Profile" />
      <div className="cr-field"><label htmlFor="dn">Display name</label>
        <input id="dn" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} /></div>
      <div className="cr-field"><label>Email</label><input value={p.email} disabled /></div>
      <p className="cr-hint">Email changes need a confirmation code sent to the new address.</p>
      <button className="cr-cta" disabled={name.trim().length < 2} onClick={async () => {
        const { error } = await supabase.from("profiles").update({ display_name: name.trim() }).eq("id", p.userId);
        if (error) say("Save failed"); else { p.setDisplayName(name.trim()); say("Profile saved"); }
      }}>Save</button></div>);
  if (id === "appearance") return (
    <div className="cr-pad"><Head title="Appearance" />
      {["Light", "Dark", "System"].map((t) => (
        <button key={t} className="cr-row" onClick={() => { setTheme(t); saveSetting("ceyo_theme", t);
          document.documentElement.dataset.theme = t.toLowerCase(); say(`Appearance: ${t}`); }}>
          <span className="cr-grow"><b>{t}</b></span>{theme === t ? <span>✓</span> : null}</button>))}</div>);
  if (id === "language") return (
    <div className="cr-pad"><Head title="Language" sub="Your bots reply in your language." />
      {[["en", "English"], ["ar", "العربية"], ["hi", "हिन्दी"]].map(([code, label]) => (
        <button key={code} className="cr-row" onClick={async () => {
          const { error } = await supabase.from("profiles").update({ language: code } as never).eq("id", p.userId);
          if (error) say("Save failed"); else { p.setLanguage(code); say("Language saved"); }
        }}><span className="cr-grow"><b>{label}</b></span>{p.language === code ? <span>✓</span> : null}</button>))}</div>);
  if (id === "notif") return (
    <div className="cr-pad"><Head title="Notifications" />
      <div className="cr-row"><span className="cr-grow"><b>Notifications</b><small>When a bot finishes work</small></span>
        <Switch label="Notifications" on={notif} onChange={async (v: boolean) => {
          if (v && "Notification" in window) { const perm = await Notification.requestPermission();
            if (perm !== "granted") { say("Notifications are blocked in your browser settings"); return; } }
          setNotif(v); saveSetting("ceyo_notif", v ? "on" : "off"); say(v ? "Notifications on" : "Notifications off");
        }} /></div>
      <div className="cr-row"><span className="cr-grow"><b>Haptics</b><small>Vibration on this device</small></span>
        <Switch label="Haptics" on={haptics} onChange={(v: boolean) => { setHaptics(v); saveSetting("ceyo_haptics", v ? "on" : "off");
          if (v) navigator.vibrate?.(30); say(v ? "Haptics on" : "Haptics off"); }} /></div></div>);
  if (id === "devices") return (
    <div className="cr-pad"><Head title="Devices" />
      <div className="cr-row"><span className="cr-grow"><b>This device</b><small>Current session</small></span></div>
      <button className="cr-cta" onClick={async () => { const { error } = await supabase.auth.signOut({ scope: "others" });
        say(error ? "Could not sign out other devices" : "Other devices signed out"); }}>Sign out other devices</button></div>);
  if (id === "dataSharing" || id === "privacy") return (
    <div className="cr-pad"><Head title="Privacy" sub="Your chats and files belong to you. Ceyo does not sell your data." />
      <button className="cr-row" onClick={() => navigate("/privacy")}><span className="cr-grow"><b>Privacy policy</b></span><span className="cr-chev">›</span></button>
      <button className="cr-row" onClick={() => navigate("/terms")}><span className="cr-grow"><b>Terms</b></span><span className="cr-chev">›</span></button>
      <button className="cr-row" onClick={() => navigate("/refund")}><span className="cr-grow"><b>Refunds</b></span><span className="cr-chev">›</span></button></div>);
  return (<div className="cr-pad"><Head title="Settings" sub="This section is not available in the clean app yet." />
    <button className="cr-cta" onClick={back}>Back</button></div>);
}
