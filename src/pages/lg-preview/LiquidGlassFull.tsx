// TRIAL-ONLY full Liquid Glass copy (?lg=1): a separate, complete copy of
// the Ceyo mobile app (home, chat, bot profile, settings, security,
// connected apps, search) rebuilt with the verbatim kit in
// src/components/liquid-glass/. Customisation is props/classes only here in
// the page; the copied engine is never edited. The normal app and
// production are untouched, and this gate/page are excluded from any
// production publish. Without WebGL2 every component keeps its plain CSS
// look; with prefers-reduced-motion the kit springs stand still.
// Standing design decisions kept: the current T155 homepage, floating
// transparent chat header (each button/pill keeps its own clean surface),
// bot-name pill with its icon, one clean circle for the pink gift button,
// messages passing under the bottom-fixed composer, no functional bounce.
import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import {
  ArrowRight,
  Bell,
  Calendar,
  Camera,
  ChevronLeft,
  Clock,
  Ellipsis,
  FileText,
  Gift,
  Globe,
  Home,
  Image as ImageIcon,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Send,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  Video,
  X,
} from "lucide-react";
import { GlassActionButton, GlassButton, GlassCard, GlassTabs } from "@/components/liquid-glass";
import { GlassTabBar } from "@/components/liquid-glass/glass-tab-bar";
import { GlassInput } from "@/components/liquid-glass/glass-input";
import {
  GlassMenu,
  GlassMenuContent,
  GlassMenuItem,
  GlassMenuSeparator,
  GlassMenuTrigger,
} from "@/components/liquid-glass/glass-menu";
import {
  GlassPopover,
  GlassPopoverClose,
  GlassPopoverContent,
  GlassPopoverTitle,
  GlassPopoverTrigger,
} from "@/components/liquid-glass/glass-popover";
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from "@/components/liquid-glass/glass-dialog";
import { GlassSlideToConfirm } from "@/components/liquid-glass/glass-slide-to-confirm";
import { GlassToaster, toast } from "@/components/liquid-glass/glass-toast";

type Screen = "home" | "chat" | "profile" | "settings" | "security" | "connect";
type TabValue = "home" | "chat" | "profile" | "settings";

interface Bot {
  id: string;
  name: string;
  last: string;
  time: string;
  unread?: boolean;
  grad: string;
  section: string;
  pinned?: boolean;
}

const INITIAL_BOTS: Bot[] = [
  { id: "ceyo", name: "سيو · Ceyo", last: "أهلًا يا حمزة، أيوة معاك…", time: "3:02 PM", unread: true, grad: "linear-gradient(145deg,#f43f8e,#7c3aed)", section: "غير مُسنَدة" },
  { id: "mkt", name: "ماركتينج ceyo.si", last: "خلص: المقال اتنشر لايف على Medium", time: "1:21 PM", grad: "linear-gradient(145deg,#38bdf8,#2563eb)", section: "غير مُسنَدة" },
  { id: "health", name: "Ceyo sites health", last: "خلصت يا حمزة — المعاينة الجديدة جاهزة", time: "3:07 PM", grad: "linear-gradient(145deg,#fb7185,#db2777)", section: "غير مُسنَدة" },
  { id: "profile", name: "ملفي الشخصي وميغسي", last: "Working…", time: "", unread: true, grad: "linear-gradient(145deg,#60a5fa,#1d4ed8)", section: "غير مُسنَدة" },
  { id: "startup", name: "ستارتاب: كريديت AI وماركتينج", last: "تصحيح صغير: مقدرتش أبعت الخطوة دي لـMain", time: "3:04 PM", grad: "linear-gradient(145deg,#fbbf24,#ea580c)", section: "التداول" },
  { id: "launch", name: "إطلاق ولستينج Ceyo", last: "خلص فحص AAB — البصمة مطابقة بالظبط", time: "1:05 PM", grad: "linear-gradient(145deg,#22d3ee,#0284c7)", section: "التداول" },
];

interface Msg {
  id: number;
  from: "me" | "bot";
  text: string;
}

const INITIAL_MSGS: Msg[] = [
  { id: 1, from: "bot", text: "أهلًا يا حمزة، أيوة معاك. جرّب تبعت رسالة وشوف الرد بيكتب حرف حرف." },
  { id: 2, from: "me", text: "تمام، جرّبنا الشكل. كمّل بقى على باقي الصفحات." },
  { id: 3, from: "bot", text: "جاهز — الرئيسية والبروفايل والإعدادات كلها بالزجاج السائل دلوقتي، من غير ما نلمس الإنتاج." },
];

const REPLIES = [
  "تمام يا حمزة، وصلتني رسالتك. دي نسخة الزجاج الكاملة — الشات والرد المتدرج شغالين هنا من غير لمس الإنتاج.",
  "حلو أوي. جرّب القوائم والإيموجي وزر الهدية فوق، وكل ده تجريبي منفصل بس.",
  "ماشي، كمّلت. لو عجبك الشكل ده ننقله للإنتاج بعد موافقتك الصريحة بس.",
];

const PROFILE_TABS = [
  { value: "about", label: "نبذة" },
  { value: "media", label: "الوسائط" },
  { value: "files", label: "الملفات" },
  { value: "links", label: "الروابط" },
  { value: "settings", label: "الإعدادات" },
] as const;
type ProfileTab = (typeof PROFILE_TABS)[number]["value"];

const BG =
  "radial-gradient(620px 420px at 85% -5%, rgba(244,63,142,.55), transparent 60%)," +
  "radial-gradient(560px 460px at -10% 25%, rgba(10,132,255,.5), transparent 60%)," +
  "radial-gradient(520px 520px at 55% 110%, rgba(124,58,237,.5), transparent 62%), #070708";

const circleBtn: React.CSSProperties = {
  width: 44,
  height: 44,
  padding: 0,
  borderRadius: "50%",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
};


// Light CSS glass surface used for LONG lists and scrolling content in the
// full copy: same translucent look (blur over the page gradient, clean
// border, soft shadow) but compositor-cheap, unlike a full WebGL refraction
// surface per card. WebGL GlassCard stays on small/floating surfaces only
// (header pill, composer, tab bar, transient popups). Props/styles only;
// the copied kit engine is untouched.
function CssGlass({ children, className, style, lazy }: { children?: ReactNode; className?: string; style?: CSSProperties; lazy?: boolean }) {
  return (
    <div
      className={className}
      style={{
        background: "rgba(255,255,255,.07)",
        border: "1px solid rgba(255,255,255,.14)",
        borderRadius: 22,
        boxShadow: "0 12px 32px rgba(0,0,0,.28)",
        backdropFilter: "blur(14px) saturate(1.35)",
        WebkitBackdropFilter: "blur(14px) saturate(1.35)",
        ...(lazy ? { contentVisibility: "auto", containIntrinsicSize: "auto 340px" } as CSSProperties : null),
        ...style,
      }}
    >
      {children}
    </div>
  );
}


// Light CSS controls for long settings/security/connect lists in the full
// copy: same labels, colours and glassy surfaces, but no per-control WebGL
// renderer. Kit Switch/Checkbox/RangeSlider/GlassSelect remain showcased on
// the preview page (?lg=preview); here they cost continuous render loops on
// every long page. Props only; kit engine untouched.
const LG_LITE_STYLE = "<media (prefers-reduced-motion: reduce){ .lg-lite, .lg-lite * { transition: none !important; } }";

function LiteRowText({ label, description }: { label?: string; description?: string }) {
  if (!label) return null;
  return (
    <span style={{ flex: 1, minWidth: 0 }}>
      <span style={{ display: "block", fontSize: 14.5, fontWeight: 600 }}>{label}</span>
      {description ? <span style={{ display: "block", fontSize: 12.5, color: "rgba(255,255,255,.6)", marginTop: 2 }}>{description}</span> : null}
    </span>
  );
}

function CssSwitch({ label, description, checked, onChange, color }: { label?: string; description?: string; checked: boolean; onChange: (v: boolean) => void; color?: string }) {
  const accent = color || "#f43f8e";
  return (
    <div className="lg-lite" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
      <style>{LG_LITE_STYLE}</style>
      <LiteRowText label={label} description={description} />
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label || "تبديل"}
        onClick={() => onChange(!checked)}
        style={{ flex: "none", width: 48, height: 28, minWidth: 48, minHeight: 28, borderRadius: 999, border: "1px solid rgba(255,255,255,.18)", background: checked ? accent : "rgba(255,255,255,.12)", overflow: "hidden", backdropFilter: "blur(8px)", WebkitBackdropFilter: "blur(8px)", position: "relative", cursor: "pointer", padding: 0, transition: "background-color .25s cubic-bezier(.05,.7,.1,1)" }}
      >
        <span style={{ position: "absolute", top: 2, right: 3, width: 22, height: 22, borderRadius: "50%", background: "rgba(255,255,255,.95)", boxShadow: "0 2px 6px rgba(0,0,0,.35)", transform: checked ? "translateX(-20px)" : "translateX(0)", transition: "transform .25s cubic-bezier(.05,.7,.1,1)" }} />
      </button>
    </div>
  );
}

function CssCheckbox({ label, description, checked, onChange, color }: { label?: string; description?: string; checked: boolean; onChange: (v: boolean) => void; color?: string }) {
  const accent = color || "#0a84ff";
  return (
    <div className="lg-lite" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%" }}>
      <style>{LG_LITE_STYLE}</style>
      <LiteRowText label={label} description={description} />
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        aria-label={label || "خيار"}
        onClick={() => onChange(!checked)}
        style={{ flex: "none", width: 26, height: 26, minWidth: 26, minHeight: 26, borderRadius: 8, border: "1px solid rgba(255,255,255,.25)", background: checked ? accent : "rgba(255,255,255,.06)", display: "grid", placeItems: "center", cursor: "pointer", padding: 0, transition: "background-color .2s cubic-bezier(.05,.7,.1,1)" }}
      >
        {checked ? (
          <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M4 12.5l5 5L20 6.5" />
          </svg>
        ) : null}
      </button>
    </div>
  );
}

function CssRange({ label, value, onChange, color }: { label?: string; value: number; onChange: (v: number) => void; color?: string; showValue?: boolean }) {
  return (
    <div style={{ width: "100%" }}>
      {label ? <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 6 }}>{label}</div> : null}
      <input type="range" min={0} max={100} value={value} aria-label={label || "سلايدر"} onChange={(e) => onChange(Number(e.target.value))} style={{ width: "100%", accentColor: color || "#f43f8e", height: 28, cursor: "pointer" }} />
    </div>
  );
}

function CssSelect({ label, placeholder, options, value, onValueChange }: { label?: string; placeholder?: string; search?: string; options: { value: string; label: string; group?: string }[]; value: string | null; onValueChange: (v: string) => void }) {
  return (
    <div style={{ width: "100%" }}>
      {label ? <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 6 }}>{label}</div> : null}
      <select value={value ?? ""} aria-label={label || placeholder || "اختيار"} onChange={(e) => onValueChange(e.target.value)} style={{ width: "100%", padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(255,255,255,.16)", background: "rgba(255,255,255,.08)", color: "inherit", fontSize: 14, cursor: "pointer" }}>
        <option value="" disabled>{placeholder || "اختار"}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

function Orb({ grad, size, children }: { grad: string; size: number; children: ReactNode }) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        flex: "none",
        display: "grid",
        placeItems: "center",
        background: grad,
        border: "1px solid rgba(255,255,255,.35)",
        color: "#fff",
        fontWeight: 800,
        fontSize: Math.max(13, Math.round(size * 0.38)),
      }}
    >
      {children}
    </span>
  );
}

const rowBtn: React.CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: 12,
  padding: "11px 12px",
  borderRadius: 18,
  background: "transparent",
  border: 0,
  color: "#fff",
  textAlign: "right",
  cursor: "pointer",
  font: "inherit",
};

const sectionLabel: React.CSSProperties = {
  fontSize: 12.5,
  fontWeight: 600,
  color: "rgba(255,255,255,.55)",
  margin: "4px 4px 8px",
};

export function LiquidGlassFull() {
  const [screen, setScreen] = useState<Screen>("home");
  const [bots, setBots] = useState<Bot[]>(INITIAL_BOTS);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [profileTab, setProfileTab] = useState<ProfileTab>("about");

  const [msgs, setMsgs] = useState<Msg[]>(INITIAL_MSGS);
  const [composer, setComposer] = useState("");
  const [homeQuery, setHomeQuery] = useState("");
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [streamText, setStreamText] = useState<string | null>(null);
  const replyIdx = useRef(0);
  const msgId = useRef(100);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  // A new screen starts at the top: the shared <main> keeps its scroll
  // position across screens, which left shorter screens (connect) scrolled
  // past the floating header. Declared before the chat auto-scroll effect
  // below so entering chat still lands at the latest message.
  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
    window.scrollTo(0, 0);
  }, [screen]);

  const [notifyOn, setNotifyOn] = useState(true);
  const [syncOn, setSyncOn] = useState(false);
  const [twoFaOn, setTwoFaOn] = useState(false);
  const [speed, setSpeed] = useState(50);
  const [lang, setLang] = useState<string | null>("ar");
  const [tz, setTz] = useState<string | null>("cairo");
  const [settingsQuery, setSettingsQuery] = useState("");
  const [secOpen, setSecOpen] = useState<"pw" | "email" | null>(null);
  const [curPw, setCurPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [apps, setApps] = useState([
    { id: "gmail", name: "Gmail", desc: "قراءة وبحث في الإيميلات", grad: "linear-gradient(145deg,#f87171,#dc2626)", connected: true },
    { id: "github", name: "GitHub", desc: "الريبو والـPRs والعمليات", grad: "linear-gradient(145deg,#a78bfa,#6d28d9)", connected: true },
    { id: "calendar", name: "Google Calendar", desc: "المواعيد والجدول", grad: "linear-gradient(145deg,#60a5fa,#2563eb)", connected: false },
    { id: "slack", name: "Slack", desc: "رسائل الشغل والقنوات", grad: "linear-gradient(145deg,#e879f9,#9333ea)", connected: false },
  ]);

  const tab: TabValue =
    screen === "home" ? "home" : screen === "chat" ? "chat" : screen === "profile" ? "profile" : "settings";

  const goTab = (v: TabValue) => {
    if (v === "chat") setScreen("chat");
    else setScreen(v);
  };

  useEffect(() => {
    const el = chatScrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, streamText, screen]);

  const sendMsg = () => {
    const text = composer.trim();
    if (!text || streamText !== null) return;
    const mine: Msg = { id: ++msgId.current, text: replyTo ? `↩ ${text}` : text, from: "me" };
    setMsgs((m) => [...m, mine]);
    setComposer("");
    setReplyTo(null);
    const full = REPLIES[replyIdx.current % REPLIES.length];
    replyIdx.current += 1;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      window.setTimeout(() => setMsgs((m) => [...m, { id: ++msgId.current, from: "bot", text: full }]), 250);
      return;
    }
    window.setTimeout(() => {
      const chars = Array.from(full);
      let i = 0;
      setStreamText("");
      const t = window.setInterval(() => {
        i += 2;
        setStreamText(chars.slice(0, i).join(""));
        if (i >= chars.length) {
          window.clearInterval(t);
          setStreamText(null);
          setMsgs((m) => [...m, { id: ++msgId.current, from: "bot", text: full }]);
        }
      }, 24);
    }, 350);
  };

  const copyText = (t: string) => {
    try {
      void navigator.clipboard?.writeText(t);
    } catch {
      /* clipboard unavailable in the trial frame */
    }
    toast("اتنسخ في الحافظة");
  };

  const visibleBots = bots.filter((b) => !hiddenIds.includes(b.id));
  const sectionNames: string[] = [];
  if (visibleBots.some((b) => b.pinned)) sectionNames.push("مثبّتة");
  for (const b of visibleBots) if (!sectionNames.includes(b.section)) sectionNames.push(b.section);
  const botsIn = (name: string) =>
    name === "مثبّتة" ? visibleBots.filter((b) => b.pinned) : visibleBots.filter((b) => b.section === name && !b.pinned);

  const openBot = (b: Bot) => {
    setBots((list) => list.map((x) => (x.id === b.id ? { ...x, unread: false } : x)));
    setScreen("chat");
  };

  const botRow = (b: Bot) => (
    <div key={b.id} style={{ display: "flex", alignItems: "center", gap: 2 }}>
      <button type="button" style={rowBtn} onClick={() => openBot(b)} aria-label={b.name}>
        <Orb grad={b.grad} size={46}>
          {b.name.trim().charAt(0) || "C"}
        </Orb>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", fontSize: 15, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {b.name}
          </span>
          <span style={{ display: "block", fontSize: 12.5, color: "rgba(255,255,255,.62)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {b.last}
          </span>
        </span>
        <span style={{ flex: "none", textAlign: "left" }}>
          <span style={{ display: "block", fontSize: 11, color: "rgba(255,255,255,.5)" }}>{b.time}</span>
          {b.unread ? (
            <span style={{ display: "block", width: 9, height: 9, borderRadius: "50%", background: "#f43f8e", margin: "5px 0 0 auto" }} />
          ) : null}
        </span>
      </button>
      <GlassMenu>
        <GlassMenuTrigger aria-label={`خيارات ${b.name}`} style={{ ...circleBtn, width: 36, height: 36 }}>
          <Ellipsis size={17} />
        </GlassMenuTrigger>
        <GlassMenuContent align="end" side="bottom">
          <GlassMenuItem
            onSelect={() => {
              setBots((list) => list.map((x) => (x.id === b.id ? { ...x, pinned: !x.pinned } : x)));
              toast(b.pinned ? "اتشال من المثبّتة" : "اتثبّت فوق");
            }}
          >
            <Pin size={16} /> {b.pinned ? "إلغاء التثبيت" : "تثبيت"}
          </GlassMenuItem>
          <GlassMenuItem onSelect={() => toast("إعادة التسمية للعرض فقط")}>إعادة تسمية</GlassMenuItem>
          <GlassMenuSeparator />
          <GlassMenuItem
            onSelect={() => {
              setHiddenIds((h) => [...h, b.id]);
              toast("اتخفى من القايمة");
            }}
          >
            إخفاء
          </GlassMenuItem>
        </GlassMenuContent>
      </GlassMenu>
    </div>
  );

  const filterMatch = (words: string) => {
    const q = settingsQuery.trim();
    return !q || words.includes(q);
  };

  return (
    <div
      dir="rtl"
      lang="ar"
      style={{
        height: "100dvh",
        color: "#fff",
        position: "relative",
        overflow: "hidden",
        background: BG,
        fontFamily: "inherit",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Floating transparent header: the bar itself has no background or
          borders; every button and the bot pill carries its own surface. */}
      <div
        style={{
          position: "absolute",
          top: 0,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          zIndex: 40,
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
          padding: "12px 14px",
          pointerEvents: "none",
        }}
      >
        {screen === "chat" ? (
          <>
            <div style={{ pointerEvents: "auto" }}>
              <GlassButton aria-label="رجوع" style={circleBtn} onClick={() => setScreen("home")}>
                <ArrowRight size={20} />
              </GlassButton>
            </div>
            <div style={{ pointerEvents: "auto", display: "flex", justifyContent: "center", flex: 1 }}>
              <GlassCard
                className="rounded-full"
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 13px 5px 6px", height: 44 }}
              >
                <Orb grad="linear-gradient(145deg,#f43f8e,#7c3aed)" size={32}>
                  C
                </Orb>
                <span style={{ fontSize: 15, fontWeight: 700, background: "none" }}>سيو · Ceyo</span>
              </GlassCard>
            </div>
            <div style={{ pointerEvents: "auto", display: "flex", gap: 8 }}>
              <GlassButton
                aria-label="هدية"
                style={circleBtn}
                onClick={() => {
                  setDiscountOpen(true);
                }}
              >
                <Gift size={21} color="#f43f8e" strokeWidth={2.2} />
              </GlassButton>
              <GlassMenu>
                <GlassMenuTrigger aria-label="خيارات الشات" style={circleBtn}>
                  <Ellipsis size={20} />
                </GlassMenuTrigger>
                <GlassMenuContent align="end" side="bottom">
                  <GlassMenuItem onSelect={() => setScreen("profile")}>عرض الملف الشخصي</GlassMenuItem>
                  <GlassMenuItem onSelect={() => setScreen("settings")}>الإعدادات</GlassMenuItem>
                  <GlassMenuSeparator />
                  <GlassMenuItem
                    onSelect={() => {
                      setMsgs([]);
                      toast("اتمسحت المحادثة في التجربة");
                    }}
                  >
                    مسح المحادثة
                  </GlassMenuItem>
                </GlassMenuContent>
              </GlassMenu>
            </div>
          </>
        ) : screen === "home" ? (
          <>
            <div style={{ pointerEvents: "auto" }}>
              <GlassButton aria-label="الملف الشخصي" style={circleBtn} onClick={() => setScreen("profile")}>
                <User size={20} />
              </GlassButton>
            </div>
            <div style={{ flex: 1 }} />
            <div style={{ pointerEvents: "auto" }}>
              <GlassPopover>
                <GlassPopoverTrigger aria-label="جديد" style={{ ...circleBtn, listStyle: "none" }}>
                  <Plus size={22} />
                </GlassPopoverTrigger>
                <GlassPopoverContent align="end">
                  <GlassPopoverTitle>جديد</GlassPopoverTitle>
                  <GlassPopoverClose onClick={() => toast("بوت جديد — للعرض فقط")}>بوت جديد</GlassPopoverClose>
                  <GlassPopoverClose onClick={() => toast("مجموعة جديدة — للعرض فقط")}>مجموعة جديدة</GlassPopoverClose>
                </GlassPopoverContent>
              </GlassPopover>
            </div>
          </>
        ) : (
          <>
            <div style={{ pointerEvents: "auto" }}>
              <GlassButton
                aria-label="رجوع"
                style={circleBtn}
                onClick={() => setScreen(screen === "home" ? "home" : screen === "profile" ? "home" : "settings")}
              >
                <ArrowRight size={20} />
              </GlassButton>
            </div>
            <div style={{ alignSelf: "center" }}>
              <GlassCard
                className="rounded-full"
                style={{ display: "flex", alignItems: "center", padding: "7px 16px" }}
              >
                <span style={{ fontSize: 16, fontWeight: 700 }}>
                  {screen === "profile" ? "الملف الشخصي" : screen === "security" ? "الأمان" : screen === "connect" ? "التطبيقات المتصلة" : "الإعدادات"}
                </span>
              </GlassCard>
            </div>
            <div style={{ flex: 1 }} />
          </>
        )}
      </div>

      <main
        ref={(el) => { mainRef.current = el; if (screen === "chat") chatScrollRef.current = el as HTMLDivElement | null; }}
        style={{
          flex: 1,
          overflowY: "auto",
          position: "relative",
          zIndex: 10,
          paddingTop: 76,
          paddingBottom: screen === "chat" ? 118 : 112,
          paddingInline: screen === "chat" ? 14 : 18,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          width: "100%",
          maxWidth: 430,
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        {screen === "home" && (
          <>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, paddingTop: 4 }}>
              <Orb grad="linear-gradient(145deg,#f43f8e,#7c3aed)" size={84}>
                C
              </Orb>
              <div style={{ fontSize: 21, fontWeight: 800 }}>Ceyo</div>
            </div>

            <CssGlass
              style={{ padding: 16, background: "linear-gradient(135deg, rgba(236,72,153,.92), rgba(124,58,237,.92))" }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ display: "grid", placeItems: "center", width: 42, height: 42, borderRadius: "50%", background: "rgba(255,255,255,.2)", flex: "none" }}>
                  <Sparkles size={21} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 16, fontWeight: 800 }}>عرض تخفيض كبير</span>
                  <span style={{ display: "block", fontSize: 12.5, color: "rgba(255,255,255,.85)" }}>تفاصيل العرض قريبًا على الأسعار</span>
                </span>
                <GlassButton size="sm" className="bg-white text-pink-600" onClick={() => setDiscountOpen(true)}>
                  شوف العرض
                </GlassButton>
              </div>
            </CssGlass>

                        <div>
              <GlassInput
                placeholder="ابحث عن بوت أو إجراء…"
                aria-label="بحث"
                value={homeQuery}
                onValueChange={(v: string) => setHomeQuery(v)}
                start={<Search size={18} />}
                clearLabel="مسح البحث"
              />
              {homeQuery.trim() !== "" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 8 }}>
                  {visibleBots.filter((b) => b.name.includes(homeQuery.trim())).map((b) => (
                    <button key={b.id} type="button" onClick={() => openBot(b)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "right", padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(255,255,255,.14)", background: "rgba(255,255,255,.07)", color: "inherit", fontSize: 14, cursor: "pointer" }}>
                      <MessageCircle size={16} />
                      <span style={{ flex: 1 }}>{b.name}</span>
                    </button>
                  ))}
                  {[
                    { v: "settings", t: "الإعدادات" },
                    { v: "profile", t: "الملف الشخصي" },
                    { v: "security", t: "الأمان" },
                  ].map((a) => (
                    <button key={a.v} type="button" onClick={() => { if (a.v === "settings") setScreen("settings"); else if (a.v === "profile") setScreen("profile"); else setScreen("security"); }} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", textAlign: "right", padding: "10px 12px", borderRadius: 14, border: "1px solid rgba(255,255,255,.14)", background: "rgba(255,255,255,.07)", color: "inherit", fontSize: 14, cursor: "pointer" }}>
                      <Sparkles size={16} />
                      <span style={{ flex: 1 }}>{a.t}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {sectionNames.map((name) => (
              <div key={name}>
                <div style={sectionLabel}>{name}</div>
                <CssGlass style={{ padding: 6 }} lazy>{botsIn(name).map(botRow)}</CssGlass>
              </div>
            ))}
            {visibleBots.length === 0 && (
              <CssGlass style={{ padding: 20 }}>
                <div style={{ textAlign: "center", color: "rgba(255,255,255,.7)", fontSize: 14 }}>
                  مفيش بوتات ظاهرة دلوقتي.
                </div>
              </CssGlass>
            )}
            <p style={{ margin: 0, fontSize: 11.5, lineHeight: 1.6, color: "rgba(255,255,255,.45)", textAlign: "center" }}>
              نسخة تجريبية كاملة منفصلة بالزجاج السائل — الإنتاج لم يُلمس.
            </p>
          </>
        )}

        {screen === "chat" && (
          <>
            <div style={{ textAlign: "center", fontSize: 11.5, color: "rgba(255,255,255,.5)" }}>اليوم</div>
            {msgs.map((m) =>
              m.from === "me" ? (
                <div key={m.id} style={{ alignSelf: "flex-end", maxWidth: "82%", background: "#ec4899", borderRadius: 20, padding: "10px 14px", fontSize: 14.5, lineHeight: 1.55 }}>
                  {m.text}
                </div>
              ) : (
                <div key={m.id} style={{ alignSelf: "flex-start", maxWidth: "86%" }}>
                  <CssGlass style={{ padding: 12 }}>
                    <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>{m.text}</div>
                  </CssGlass>
                  <div style={{ display: "flex", gap: 6, marginTop: 6, alignItems: "center" }}>
                    <GlassMenu>
                      <GlassMenuTrigger aria-label="خيارات الرسالة" style={{ ...circleBtn, width: 34, height: 34 }}>
                        <Ellipsis size={16} />
                      </GlassMenuTrigger>
                      <GlassMenuContent align="start" side="bottom">
                        <div style={{ display: "flex", gap: 4, padding: "6px 8px" }}>
                          {["👍", "❤️", "😂"].map((e) => (
                            <button
                              key={e}
                              type="button"
                              aria-label={`تفاعل ${e}`}
                              onClick={() => toast(`اتحط تفاعل ${e}`)}
                              style={{ width: 36, height: 36, borderRadius: "50%", border: "1px solid rgba(255,255,255,.2)", background: "rgba(255,255,255,.08)", fontSize: 16, cursor: "pointer" }}
                            >
                              {e}
                            </button>
                          ))}
                        </div>
                        <GlassMenuSeparator />
                        <GlassMenuItem onSelect={() => setReplyTo(m)}>رد</GlassMenuItem>
                        <GlassMenuItem onSelect={() => copyText(m.text)}>نسخ</GlassMenuItem>
                      </GlassMenuContent>
                    </GlassMenu>
                  </div>
                </div>
              ),
            )}
            {streamText !== null && (
              <div style={{ alignSelf: "flex-start", maxWidth: "86%" }}>
                <CssGlass style={{ padding: 12 }}>
                  <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>
                    {streamText}
                    <span
                      aria-hidden
                      style={{ display: "inline-block", width: 2, height: 16, borderRadius: 1, background: "rgba(255,255,255,.85)", marginInlineStart: 2, verticalAlign: -3 }}
                    />
                  </div>
                </CssGlass>
              </div>
            )}
          </>
        )}

        {screen === "profile" && (
          <>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, paddingTop: 6 }}>
              <Orb grad="linear-gradient(145deg,#f43f8e,#7c3aed)" size={88}>
                C
              </Orb>
              <div style={{ fontSize: 19, fontWeight: 800 }}>سيو · Ceyo</div>
              <div style={{ fontSize: 13, color: "rgba(255,255,255,.6)" }}>@ceyo — مساعدك الذكي</div>
              <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap", justifyContent: "center" }}>
                <GlassButton material="tinted" className="bg-pink-500 text-white" icon={<MessageCircle size={17} />} onClick={() => setScreen("chat")}>
                  بدء محادثة
                </GlassButton>
                <div dir="ltr">
                  <GlassActionButton size="md" successLabel={<span>تم</span>} onAction={() => new Promise((r) => setTimeout(r, 700))}>
                    <span style={{ paddingLeft: 6, paddingRight: 12 }}>جرّبها</span>
                  </GlassActionButton>
                </div>
              </div>
            </div>

            <GlassTabs
              aria-label="أقسام الملف الشخصي"
              options={PROFILE_TABS}
              value={profileTab}
              onValueChange={(v) => setProfileTab(v as ProfileTab)}
              size="md"
            />

            <CssGlass style={{ padding: 16 }}>
              {profileTab === "about" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 12, fontSize: 14, lineHeight: 1.7 }}>
                  <div>مساعد ذكي بيشتغل على مهامك اليومية: الشات والملفات والبحث والأتمتة — بنفس لغة الزجاج السائل في النسخة دي.</div>
                  <div style={{ color: "rgba(255,255,255,.65)" }}>المعرف: سيو · Ceyo</div>
                  <div style={{ color: "rgba(255,255,255,.65)" }}>اللغة: العربية والإنجليزية</div>
                </div>
              )}
              {profileTab === "media" && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
                  {["linear-gradient(145deg,#f43f8e,#7c3aed)", "linear-gradient(145deg,#38bdf8,#2563eb)", "linear-gradient(145deg,#fbbf24,#ea580c)", "linear-gradient(145deg,#34d399,#059669)", "linear-gradient(145deg,#a78bfa,#6d28d9)", "linear-gradient(145deg,#fb7185,#be123c)"].map((g, i) => (
                    <div key={i} style={{ aspectRatio: "1", borderRadius: 14, background: g, border: "1px solid rgba(255,255,255,.25)" }} />
                  ))}
                </div>
              )}
              {profileTab === "files" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {["تقرير-الأسبوع.pdf", "خطة-الإطلاق.txt", "لقطة-الشات.png"].map((f) => (
                    <button
                      key={f}
                      type="button"
                      style={rowBtn}
                      onClick={() => toast("فتح الملف للعرض فقط")}
                    >
                      <FileText size={18} />
                      <span style={{ flex: 1, fontSize: 14 }}>{f}</span>
                      <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                    </button>
                  ))}
                </div>
              )}
              {profileTab === "links" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  {[["موقع Ceyo", "ceyo.si"], ["المعاينة الكاملة", "النسخة التجريبية الحالية"]].map(([t, s]) => (
                    <button key={t} type="button" style={rowBtn} onClick={() => toast("الرابط للعرض فقط")}>
                      <Link2 size={18} />
                      <span style={{ flex: 1 }}>
                        <span style={{ display: "block", fontSize: 14, fontWeight: 600 }}>{t}</span>
                        <span style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,.6)" }}>{s}</span>
                      </span>
                      <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                    </button>
                  ))}
                </div>
              )}
              {profileTab === "settings" && (
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <button type="button" style={rowBtn} onClick={() => setScreen("settings")}>
                    <SettingsIcon size={18} />
                    <span style={{ flex: 1, fontSize: 14 }}>إعدادات البوت</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                  <button type="button" style={rowBtn} onClick={() => setScreen("security")}>
                    <ShieldCheck size={18} />
                    <span style={{ flex: 1, fontSize: 14 }}>الأمان والخصوصية</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                </div>
              )}
            </CssGlass>
          </>
        )}

        {screen === "settings" && (
          <>
            <GlassInput
              placeholder="دوّر في الإعدادات…"
              aria-label="بحث في الإعدادات"
              value={settingsQuery}
              onValueChange={(v: string) => setSettingsQuery(v)}
              start={<Search size={18} />}
              clearLabel="مسح البحث"
            />

            {filterMatch("الحساب الملف الشخصي البريد") && (
              <div>
                <div style={sectionLabel}>الحساب</div>
                <CssGlass style={{ padding: 6 }}>
                  <button type="button" style={rowBtn} onClick={() => setScreen("profile")}>
                    <User size={18} />
                    <span style={{ flex: 1, fontSize: 14.5 }}>الملف الشخصي</span>
                    <span style={{ fontSize: 12.5, color: "rgba(255,255,255,.55)" }}>Hamza</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                  <button type="button" style={rowBtn} onClick={() => setScreen("security")}>
                    <Mail size={18} />
                    <span style={{ flex: 1, fontSize: 14.5 }}>البريد الإلكتروني</span>
                    <span style={{ fontSize: 12.5, color: "rgba(255,255,255,.55)" }}>elgizanewio@gmail.com</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                  <button type="button" style={rowBtn} onClick={() => setScreen("security")}>
                    <ShieldCheck size={18} />
                    <span style={{ flex: 1, fontSize: 14.5 }}>الأمان</span>
                    <span style={{ fontSize: 12.5, color: "rgba(255,255,255,.55)" }}>كلمة المرور والمصادقة</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                </CssGlass>
              </div>
            )}

            {(filterMatch("التفضيلات اللغة المنطقة الزمنية timezone language") ||
              filterMatch("الإشعارات المزامنة سرعة الرد")) && (
              <div>
                <div style={sectionLabel}>التفضيلات</div>
                <CssGlass style={{ padding: 16 }}>
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {filterMatch("الإشعارات") && (
                      <CssSwitch label="الإشعارات" description="تنبيهات الردود الجديدة" checked={notifyOn} onChange={setNotifyOn} color="#f43f8e" />
                    )}
                    {filterMatch("المزامنة") && (
                      <CssCheckbox label="مزامنة تلقائية" description="حدّث البوتات أول ما توصل" checked={syncOn} onChange={setSyncOn} color="#0a84ff" />
                    )}
                    {filterMatch("سرعة الرد") && (
                      <CssRange label="سرعة الرد" value={speed} onChange={setSpeed} color="#f43f8e" showValue={false} />
                    )}
                    {filterMatch("اللغة language") && (
                      <CssSelect
                        label="اللغة"
                        placeholder="اختار اللغة"
                        options={[
                          { value: "ar", label: "العربية" },
                          { value: "en", label: "English" },
                        ]}
                        value={lang}
                        onValueChange={(v) => {
                          setLang(v);
                          toast("اتحفظت اللغة في التجربة");
                        }}
                      />
                    )}
                    {filterMatch("المنطقة الزمنية timezone") && (
                      <CssSelect
                        label="المنطقة الزمنية"
                        placeholder="اختار المنطقة الزمنية"
                        search="دوّر في المناطق الزمنية"
                        options={[
                          { value: "cairo", label: "القاهرة (Africa/Cairo)", group: "أفريقيا" },
                          { value: "riyadh", label: "الرياض (Asia/Riyadh)", group: "آسيا" },
                          { value: "dubai", label: "دبي (Asia/Dubai)", group: "آسيا" },
                          { value: "utc", label: "UTC", group: "عالمي" },
                        ]}
                        value={tz}
                        onValueChange={(v) => {
                          setTz(v);
                          toast("اتحفظت المنطقة الزمنية في التجربة");
                        }}
                      />
                    )}
                  </div>
                </CssGlass>
              </div>
            )}

            {filterMatch("عام التطبيقات المتصلة عن") && (
              <div>
                <div style={sectionLabel}>عام</div>
                <CssGlass style={{ padding: 6 }}>
                  <button type="button" style={rowBtn} onClick={() => setScreen("connect")}>
                    <Link2 size={18} />
                    <span style={{ flex: 1, fontSize: 14.5 }}>التطبيقات المتصلة</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                  <button type="button" style={rowBtn} onClick={() => toast("النسخة التجريبية الكاملة — الإصدار للعرض")}>
                    <Bell size={18} />
                    <span style={{ flex: 1, fontSize: 14.5 }}>عن التطبيق</span>
                    <span style={{ fontSize: 12.5, color: "rgba(255,255,255,.55)" }}>تجريبي</span>
                    <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                  </button>
                </CssGlass>
              </div>
            )}
            {settingsQuery.trim() && !filterMatch("الحساب") && !filterMatch("التفضيلات") && !filterMatch("عام") && (
              <CssGlass style={{ padding: 20 }}>
                <div style={{ textAlign: "center", color: "rgba(255,255,255,.7)", fontSize: 14 }}>مفيش نتايج مطابقة للبحث.</div>
              </CssGlass>
            )}
          </>
        )}

        {screen === "security" && (
          <>
            <div>
              <div style={sectionLabel}>كلمة المرور</div>
              <CssGlass style={{ padding: 6 }}>
                <button
                  type="button"
                  style={rowBtn}
                  onClick={() => setSecOpen(secOpen === "pw" ? null : "pw")}
                  aria-expanded={secOpen === "pw"}
                >
                  <Lock size={18} />
                  <span style={{ flex: 1, fontSize: 14.5 }}>تغيير كلمة المرور</span>
                  <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                </button>
                {secOpen === "pw" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 10px 10px" }}>
                    <GlassInput placeholder="كلمة المرور الحالية" type="password" aria-label="كلمة المرور الحالية" value={curPw} onValueChange={(v: string) => setCurPw(v)} />
                    <GlassInput placeholder="كلمة المرور الجديدة" type="password" aria-label="كلمة المرور الجديدة" value={newPw} onValueChange={(v: string) => setNewPw(v)} />
                    <GlassButton
                      material="tinted"
                      className="bg-pink-500 text-white"
                      onClick={() => {
                        if (curPw && newPw.length >= 6) toast.success("اتغيرت كلمة المرور في التجربة");
                        else toast("اكتب كلمة المرور الحالية وجديدة 6 حروف على الأقل");
                      }}
                    >
                      حفظ كلمة المرور
                    </GlassButton>
                  </div>
                )}
              </CssGlass>
            </div>

            <div>
              <div style={sectionLabel}>البريد والمصادقة</div>
              <CssGlass style={{ padding: 6 }}>
                <button
                  type="button"
                  style={rowBtn}
                  onClick={() => setSecOpen(secOpen === "email" ? null : "email")}
                  aria-expanded={secOpen === "email"}
                >
                  <Mail size={18} />
                  <span style={{ flex: 1, fontSize: 14.5 }}>تغيير البريد الإلكتروني</span>
                  <ChevronLeft size={16} style={{ opacity: 0.55 }} />
                </button>
                {secOpen === "email" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "4px 10px 10px" }}>
                    <div style={{ fontSize: 13, color: "rgba(255,255,255,.65)" }}>الحالي: elgizanewio@gmail.com</div>
                    <GlassInput placeholder="البريد الجديد" type="email" aria-label="البريد الجديد" value={newEmail} onValueChange={(v: string) => setNewEmail(v)} />
                    <GlassButton
                      material="tinted"
                      className="bg-pink-500 text-white"
                      onClick={() => (newEmail.includes("@") ? toast.success("اتحفظ البريد في التجربة") : toast("اكتب بريدًا صحيحًا"))}
                    >
                      حفظ البريد
                    </GlassButton>
                  </div>
                )}
                <div style={{ padding: "12px" }}>
                  <CssSwitch label="المصادقة الثنائية" description="رمز إضافي عند تسجيل الدخول" checked={twoFaOn} onChange={setTwoFaOn} color="#f43f8e" />
                </div>
              </CssGlass>
            </div>

            <div>
              <div style={sectionLabel}>منطقة الخطر</div>
              <CssGlass style={{ padding: 16 }}>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ fontSize: 14, color: "rgba(255,255,255,.75)" }}>حذف الحساب نهائي ومش هينفع يرجع. دي نسخة تجريبية — التأكيد هنا للعرض فقط ومش هيحذف حاجة.</div>
                  <div
                    style={{
                      padding: 6,
                      borderRadius: 999,
                      background: "rgba(255,255,255,.06)",
                      border: "1px solid rgba(255,255,255,.14)",
                    }}
                  >
                    <GlassSlideToConfirm
                      fillClassName="bg-red-500 text-white"
                      pendingLabel="جاري التأكيد…"
                      successLabel="تجريبي فقط"
                      onConfirm={() => {
                        toast.success("تجريبي فقط — لم يتم حذف شيء");
                        return new Promise((r) => setTimeout(r, 600));
                      }}
                    >
                      مرّر لحذف الحساب
                    </GlassSlideToConfirm>
                  </div>
                </div>
              </CssGlass>
            </div>
          </>
        )}

        {screen === "connect" && (
          <>
            <div style={{ fontSize: 13.5, color: "rgba(255,255,255,.65)", lineHeight: 1.7 }}>
              وصّل خدماتك عشان البوتات تقدر تشتغل عليها من الشات مباشرة. التوصيل هنا للعرض التجريبي بس.
            </div>
            <CssGlass style={{ padding: 6 }}>
              {apps.map((a) => (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 12px" }}>
                  <Orb grad={a.grad} size={42}>
                    {a.name.charAt(0)}
                  </Orb>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontSize: 14.5, fontWeight: 600 }}>{a.name}</span>
                    <span style={{ display: "block", fontSize: 12.5, color: "rgba(255,255,255,.6)" }}>{a.desc}</span>
                  </span>
                  {a.connected ? (
                    <CssSwitch
                      label=""
                      checked={a.connected}
                      onChange={(v) => {
                        setApps((list) => list.map((x) => (x.id === a.id ? { ...x, connected: v } : x)));
                        toast(v ? `اتوصّل ${a.name} في التجربة` : `اتفصل ${a.name} في التجربة`);
                      }}
                      color="#22c55e"
                    />
                  ) : (
                    <GlassButton
                      size="sm"
                      onClick={() => {
                        setApps((list) => list.map((x) => (x.id === a.id ? { ...x, connected: true } : x)));
                        toast.success(`اتوصّل ${a.name} في التجربة`);
                      }}
                    >
                      توصيل
                    </GlassButton>
                  )}
                </div>
              ))}
            </CssGlass>
            <div style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12.5, color: "rgba(255,255,255,.55)" }}>
              <Calendar size={15} />
              <span>Google Calendar وخدمات تانية ممكن تتضاف هنا بعد اشتراكك.</span>
            </div>
          </>
        )}
      </main>

      {screen === "chat" && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            insetInlineStart: 0,
            insetInlineEnd: 0,
            zIndex: 40,
            padding: "10px 14px 14px",
            display: "flex",
            flexDirection: "column",
            gap: 8,
            maxWidth: 430,
            margin: "0 auto",
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          {replyTo && (
            <GlassCard className="rounded-full">
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 8px 6px 12px", fontSize: 12.5 }}>
                <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "rgba(255,255,255,.8)" }}>
                  رد على: {replyTo.text}
                </span>
                <button
                  type="button"
                  aria-label="إلغاء الرد"
                  onClick={() => setReplyTo(null)}
                  style={{ width: 28, height: 28, borderRadius: "50%", border: 0, background: "rgba(255,255,255,.12)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer", flex: "none" }}
                >
                  <X size={14} />
                </button>
              </div>
            </GlassCard>
          )}
          <div dir="ltr" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <GlassPopover>
              <GlassPopoverTrigger aria-label="إرفاق" style={circleBtn}>
                <Plus size={22} />
              </GlassPopoverTrigger>
              <GlassPopoverContent align="start" side="top">
                <GlassPopoverTitle>إرفاق</GlassPopoverTitle>
                <GlassPopoverClose onClick={() => toast("الكاميرا للعرض فقط")}>
                  <Camera size={16} /> الكاميرا
                </GlassPopoverClose>
                <GlassPopoverClose onClick={() => toast("الصور للعرض فقط")}>
                  <ImageIcon size={16} /> الصور
                </GlassPopoverClose>
                <GlassPopoverClose onClick={() => toast("الفيديو للعرض فقط")}>
                  <Video size={16} /> الفيديو
                </GlassPopoverClose>
                <GlassPopoverClose onClick={() => toast("الملفات للعرض فقط")}>
                  <FileText size={16} /> الملفات
                </GlassPopoverClose>
              </GlassPopoverContent>
            </GlassPopover>
            <div style={{ flex: 1, minWidth: 0 }}>
              <GlassInput
                placeholder="Ask Ceyo…"
                aria-label="رسالتك إلى Ceyo"
                value={composer}
                onValueChange={(v: string) => setComposer(v)}
                clearLabel="مسح النص"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMsg();
                  }
                }}
              />
            </div>
            <GlassButton
              aria-label="إرسال"
              material="tinted"
              className="bg-pink-500 text-white"
              style={circleBtn}
              disabled={!composer.trim()}
              onClick={sendMsg}
            >
              <Send size={18} />
            </GlassButton>
          </div>
        </div>
      )}

      {screen !== "chat" && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            insetInlineStart: 0,
            insetInlineEnd: 0,
            zIndex: 40,
            display: "flex",
            justifyContent: "center",
            padding: "0 10px 12px",
            pointerEvents: "none",
          }}
        >
          <div style={{ pointerEvents: "auto" }}>
            <GlassTabBar
              aria-label="أقسام التطبيق"
              items={[
                { value: "home", label: "الرئيسية", icon: <Home size={20} /> },
                { value: "chat", label: "الشات", icon: <MessageCircle size={20} /> },
                { value: "profile", label: "البروفايل", icon: <User size={20} /> },
                { value: "settings", label: "الإعدادات", icon: <SettingsIcon size={20} /> },
              ]}
              value={tab}
              onValueChange={(v) => goTab(v as TabValue)}
            />
          </div>
        </div>
      )}

      <GlassDialog open={discountOpen} onOpenChange={setDiscountOpen}>
        <GlassDialogContent>
          <GlassDialogTitle>عرض التخفيض الكبير</GlassDialogTitle>
          <GlassDialogDescription>
            تفاصيل العرض بتتجهز دلوقتي — النسبة والشروط والأسعار النهائية هتتعلن هنا قريب. الأسعار الحالية لم تتغير.
          </GlassDialogDescription>
          <GlassDialogFooter>
            <GlassDialogClose variant="solid">تمام</GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      <GlassToaster />
    </div>
  );
}
