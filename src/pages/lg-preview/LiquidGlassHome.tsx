// TRIAL-ONLY homepage Liquid Glass preview (?lg=home): the approved
// homepage rebuilt to that page's exact measured layout (header 76px,
// C avatar and + at 48px, 104px Ceyo mascot with gold star badge, flat
// 75px bot rows with real bot/group avatars, bottom star / ... / Search
// bar at 50/50/52px). Clean CSS glass on every homepage button and on
// all three menus (create +, bottom ..., long-press row menu) since
// the 2 Jan 2027 rework: no WebGL engine, no canvases, final look from
// frame one, the surface is the button itself; rows stay flat. The
// long-press menu has NO Mute row (removed at Hamza's request).
// Demo seed mirrors the ordinary trial demo exactly (same agents,
// group, sessions and row order). Excluded from any production publish.
import { useMemo, useRef, useState, type CSSProperties } from "react";
import { Archive, ChevronDown, Crown, Gift, MailOpen, MoreHorizontal, PinOff, Plus, Search, Star, Ticket } from "lucide-react";
import { BotAvatar, GroupRowAvatar } from "@/pages/agent/hub/HubParts";
import { SubscriptionStar } from "@/components/common/SubscriptionStar";
import type { AgentInfo } from "@/lib/agentsky/client";
import "@/styles/subscriptions.css"; // sizes SubscriptionStar exactly as on the ordinary homepage

const BG = "#000";
const INK = "#fff";
const MUTED = "oklch(0.62 0 0)";
const FONT = '"DM Sans","Readex Pro",system-ui,sans-serif';

// First-paint glass fallback (same signature as lg-lite): without it the
// homepage hosts sat on the kit stock CSS look -- solid rgb(38,38,38)
// flat dark blobs -- from first frame until the shared WebGL engine had
// compiled and drawn, which is the "glass takes time to load" gap Hamza
// sees here. These inline styles paint the final dark-glass signature
// (translucent fill, bright rim border, top highlight shadow, blurred
// backdrop, white ink) from the first frame; theme-fixed stops the
// index.css dark/light bg/border remap (!important) from overriding
// them, and there is deliberately no background-image gradient so the
// data-glass-ready swap is only a short background-color/box-shadow
// crossfade over the canvas that just drew (a gradient would snap off
// instantly -- it is not transitionable). Same size/place throughout;
// the discount card needs none (its gradient face paints instantly).
const glassFallbackCommon: CSSProperties = {
  color: "#fff",
  border: "1px solid rgba(255,255,255,.38)",
  overflow: "hidden",
  isolation: "isolate",
  backdropFilter: "blur(18px) saturate(1.5)",
  WebkitBackdropFilter: "blur(18px) saturate(1.5)",
  transition: "transform .16s cubic-bezier(.05,.7,.1,1)",
};

const glassFallbackBtn: CSSProperties = {
  ...glassFallbackCommon,
  background: "linear-gradient(145deg, rgba(255,255,255,.20), rgba(255,255,255,.07))",
  boxShadow:
    "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 1px rgba(255,255,255,.10), 0 4px 14px rgba(0,0,0,.22)",
};

const glassFallbackCard: CSSProperties = {
  ...glassFallbackCommon,
  background: "linear-gradient(145deg, rgba(255,255,255,.16), rgba(255,255,255,.06))",
  boxShadow:
    "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 1px rgba(255,255,255,.08), 0 4px 14px rgba(0,0,0,.20)",
};

// Menu surface: same clean glass language as the buttons, a touch
// denser so rows stay readable over whatever passes behind. CSS only.
const cssGlassMenu: CSSProperties = {
  color: "#fff",
  border: "1px solid rgba(255,255,255,.24)",
  background: "linear-gradient(160deg, rgba(46,46,54,.80), rgba(22,22,27,.78))",
  backdropFilter: "blur(20px) saturate(1.45)",
  WebkitBackdropFilter: "blur(20px) saturate(1.45)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), 0 18px 44px rgba(0,0,0,.50)",
};

const headerBtn: CSSProperties = {
  ...glassFallbackBtn,
  width: 48, height: 48, minWidth: 48, minHeight: 48, padding: 0,
  borderRadius: "50%", display: "inline-flex", alignItems: "center",
  justifyContent: "center", flex: "none", color: INK,
};

// Hamza (2 Jan): glass on ALL homepage buttons, not only C, + and
// search — the bottom-bar star and ... buttons are GlassButtons too,
// at their exact measured 50px size. Same treatment as the header
// GlassButtons (size/centre only; the glass owns surface/border).
const bottomBtn: CSSProperties = {
  ...glassFallbackBtn,
  width: 50, height: 50, minWidth: 50, minHeight: 50, padding: 0,
  borderRadius: "50%", display: "inline-flex", alignItems: "center",
  justifyContent: "center", flex: "none", color: INK,
};

const DEMO_MAIN: AgentInfo = { id: "demo-main", name: "Ceyo", description: "Your main assistant", color: "mono", prompt: "", isDefault: true, createdAt: "" };
const DEMO_HELPER: AgentInfo = { id: "demo-helper", name: "Helper", description: "Organizes tasks and replies", color: "ember", prompt: "", isDefault: false, createdAt: "" };
const DEMO_ANALYST: AgentInfo = { id: "demo-analyst", name: "Analyst", description: "Research and data analysis", color: "mint", prompt: "", isDefault: false, createdAt: "" };
const DEMO_LEAD: AgentInfo = { id: "demo-lead", name: "Trading Lead", description: "Group coordinator", color: "rose", prompt: "", isDefault: false, createdAt: "" };
const GROUP_MEMBERS = [DEMO_MAIN, DEMO_ANALYST, DEMO_HELPER];

interface RowDef { id: string; name: string; sub: string; time: string; agent?: AgentInfo; group?: boolean; }

const SECTIONS: { title: string; rows: RowDef[] }[] = [
  {
    title: "Unassigned",
    rows: [
      { id: "lead-bot", name: "Trading Lead", sub: "Transfer order approved", time: "now", agent: DEMO_LEAD },
      { id: "helper", name: "Helper", sub: "Cleanup done, next step agreed", time: "12m", agent: DEMO_HELPER },
      { id: "analyst", name: "Analyst", sub: "Research and data analysis", time: "", agent: DEMO_ANALYST },
    ],
  },
  {
    title: "Trading",
    rows: [
      { id: "lead-group", name: "Trading Lead", sub: "Transfer order approved", time: "now", group: true },
    ],
  },
];

const rowMain: CSSProperties = {
  width: "100%", display: "flex", alignItems: "center", gap: 14,
  padding: "14px 12px", minHeight: 75, background: "transparent",
  border: 0, borderRadius: 0, boxShadow: "none", color: INK,
  textAlign: "left", cursor: "pointer", boxSizing: "border-box", fontFamily: FONT,
};

const plusMenuBtn: CSSProperties = {
  display: "block", width: "100%", padding: "11px 18px", fontSize: 15,
  fontFamily: FONT, border: 0, background: "transparent", color: INK,
  textAlign: "left", cursor: "pointer",
};

const appsMenuBtn: CSSProperties = {
  display: "flex", width: "100%", minHeight: 46, alignItems: "center",
  gap: 11, padding: "8px 12px", borderRadius: 14, border: 0,
  background: "transparent", color: INK, fontSize: 15, fontFamily: FONT,
  textAlign: "left", cursor: "pointer",
};

function RowAvatar({ row }: { row: RowDef }) {
  if (row.group) {
    return (
      <GroupRowAvatar
        label={row.name}
        portraits={GROUP_MEMBERS.map((m) => <BotAvatar key={m.id} agent={m} size={22} />)}
      />
    );
  }
  return <span className="hub-row-avatar-wrap"><BotAvatar agent={row.agent!} size={36} /></span>;
}

export function LiquidGlassHome() {
  const [query, setQuery] = useState("");
  const [plusOpen, setPlusOpen] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState("");
  // Long-press row menu (Hamza spec 2 Jan, ref screenshot): glass panel
  // over the list, icon+label rows Mark as Read / Unpin / separator /
  // Archive chat (Mute row removed at Hamza's request, 2 Jan); closes
  // on outside tap or selection. Preview-only.
  const [rowMenu, setRowMenu] = useState<{ row: RowDef; x: number; y: number } | null>(null);
  const pressTimer = useRef<number | null>(null);
  const menuOpenedAt = useRef(0);
  const clearPress = () => { if (pressTimer.current) { window.clearTimeout(pressTimer.current); pressTimer.current = null; } };
  const startPress = (row: RowDef) => (e: React.PointerEvent<HTMLButtonElement>) => {
    clearPress();
    const rect = e.currentTarget.getBoundingClientRect();
    pressTimer.current = window.setTimeout(() => {
      menuOpenedAt.current = Date.now();
      setRowMenu({ row, x: rect.left, y: rect.bottom + 8 });
    }, 480);
  };
  const noticeTimer = useRef<number | null>(null);

  const showNotice = (text: string) => {
    setNotice(text);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 2000);
  };

  const toggleSection = (title: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(title)) next.delete(title); else next.add(title);
      return next;
    });

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return SECTIONS;
    return SECTIONS.map((s) => ({
      title: s.title,
      rows: s.rows.filter((r) => r.name.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q)),
    })).filter((s) => s.rows.length > 0);
  }, [query]);

  return (
    <div
      dir="ltr"
      lang="en"
      className="lg-home"
      style={{
        height: "100dvh", color: INK, position: "relative", overflow: "hidden",
        background: BG, fontFamily: FONT, display: "flex", flexDirection: "column",
        maxWidth: 430, margin: "0 auto", width: "100%", boxSizing: "border-box",
      }}
    >
      <style>{"@keyframes lg-h-down{from{opacity:0;transform:translateY(-8px) scale(.92)}to{opacity:1;transform:none}} @keyframes lg-h-up{from{opacity:0;transform:translateY(10px) scale(.92)}to{opacity:1;transform:none}} .lg-home .lg-hmenu-d{animation:lg-h-down .26s cubic-bezier(.05,.7,.1,1) both;transform-origin:top right} .lg-home .lg-hmenu-u{animation:lg-h-up .26s cubic-bezier(.05,.7,.1,1) both;transform-origin:bottom left} .lg-home .lg-hmenu-r{animation:lg-h-down .26s cubic-bezier(.05,.7,.1,1) both;transform-origin:top left} .lg-home [data-lgbtn]:active{transform:scale(.94)} html:root .lg-home .lg-liquid,html:root .lg-home [data-lgbtn]{border:1px solid rgba(255,255,255,.38)!important} .lg-liquid,.lg-home [data-lgbtn]{position:relative;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -10px 16px rgba(255,255,255,.06),inset 1px 0 0 rgba(255,255,255,.1),inset -1px 0 0 rgba(255,255,255,.06),0 4px 14px rgba(0,0,0,.22)!important;transition:transform .28s cubic-bezier(.34,1.4,.64,1),border-color .15s cubic-bezier(.31,.94,.34,1),background-color .15s cubic-bezier(.31,.94,.34,1),opacity .15s cubic-bezier(.31,.94,.34,1)!important} .lg-liquid:active,.lg-home [data-lgbtn]:active{transform:scale(.94)} .lg-liquid-static:active{transform:none!important} .lg-liquid::before,.lg-home [data-lgbtn]::before{content:'';position:absolute;top:-12%;bottom:-12%;left:0;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16) 45%,rgba(255,255,255,.04) 62%,transparent);transform:translateX(-170%) skewX(-14deg);animation:lg-sheen 5.4s cubic-bezier(.4,0,.2,1) infinite;pointer-events:none;opacity:.55} .lg-liquid::after,.lg-home [data-lgbtn]::after{content:'';position:absolute;inset:0;background:radial-gradient(120% 90% at 28% 16%,rgba(255,255,255,.17),rgba(255,255,255,.05) 42%,transparent 62%);animation:lg-drift 8s ease-in-out infinite alternate;pointer-events:none} .lg-liquid:active::before,.lg-home [data-lgbtn]:active::before{opacity:1} @keyframes lg-sheen{0%{transform:translateX(-170%) skewX(-14deg)}38%{transform:translateX(340%) skewX(-14deg)}100%{transform:translateX(340%) skewX(-14deg)}} @keyframes lg-drift{from{transform:translate3d(-3%,-5%,0) scale(1.03)}to{transform:translate3d(4%,6%,0) scale(1.06)}} @keyframes lg-spec{from{transform:translate3d(-4%,-6%,0) scale(1.03)}to{transform:translate3d(5%,8%,0) scale(1.07)}} @supports (animation-timeline:scroll()){.lg-liquid::after,.lg-home [data-lgbtn]::after{animation:lg-spec linear both;animation-timeline:scroll(nearest block)}}  @media (prefers-reduced-motion: reduce){ .lg-home, .lg-home * { transition: none !important; animation: none !important; } }"}</style>

      {/* Header: measured 76px, padding 12px 16px 4px, buttons 48px at y18.
          Floating like the chat header: absolutely positioned over the
          full-height scroller (no background/border of its own), so rows
          pass behind the C/+ glass while scrolling and emerge below it.
          Resting clearance is paddingTop on main below. The bar itself
          takes no touches except its buttons/menu. */}
      <header style={{ minHeight: 76, padding: "12px 16px 4px", display: "flex", alignItems: "center", justifyContent: "space-between", position: "absolute", top: 0, left: 0, right: 0, pointerEvents: "none", zIndex: appsOpen ? 43 : plusOpen ? 46 : 45, boxSizing: "border-box" }}>
        <button type="button" data-lgbtn aria-label="Account" style={{ ...headerBtn, pointerEvents: "auto", cursor: "pointer", fontFamily: FONT }} onClick={() => showNotice("Preview only — profile lives in the normal trial")}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>C</span>
        </button>
        <div style={{ position: "relative", pointerEvents: "auto" }}>
          <button type="button" data-lgbtn aria-label="Create" style={{ ...headerBtn, cursor: "pointer" }} onClick={() => { setAppsOpen(false); setPlusOpen((v) => !v); }}>
            <Plus size={22} />
          </button>
          {plusOpen && (
            <div role="menu" className="lg-hmenu-d" style={{ ...cssGlassMenu, position: "absolute", top: 54, right: 0, zIndex: 90, minWidth: 240, padding: "8px 0", borderRadius: 22 }}>
              {["New Bot", "New Group"].map((label) => (
                <button key={label} type="button" role="menuitem" style={plusMenuBtn} onClick={() => { setPlusOpen(false); showNotice(`${label} — preview only`); }}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main style={{ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "76px 16px 124px", boxSizing: "border-box", position: "relative" }}>
        {/* Primary mascot: measured button y84 h150, character 104px, star badge 26px. */}
        <button
          type="button"
          aria-label="Open Ceyo"
          onClick={() => showNotice("Preview only — open the normal trial to chat")}
          style={{ display: "flex", width: "100%", alignItems: "center", flexDirection: "column", margin: "clamp(56px,14dvh,132px) 0 18px", padding: "6px 16px 10px", border: 0, background: "transparent", color: INK, cursor: "pointer", fontFamily: FONT, boxSizing: "border-box" }}
        >
          <span style={{ position: "relative", display: "grid", placeItems: "center", marginBottom: 9 }}>
            <BotAvatar agent={DEMO_MAIN} size={104} state="idle" />
            <i style={{ position: "absolute", inset: "auto -2px 2px auto", width: 26, height: 26, display: "grid", placeItems: "center", borderRadius: "50%", background: "#f5b400", color: "#fff", border: "3px solid #000" }}>
              <Star size={13} fill="currentColor" strokeWidth={0} />
            </i>
          </span>
          <strong style={{ fontSize: 16, fontWeight: 500, lineHeight: 1.3 }}>Ceyo</strong>
        </button>

        {/* Discount placeholder removed in trial preview (2 Jan 2027): no real offer backs it, so it must not show as unfinished copy until Hamza approves a real offer. */}

        {sections.map((section) => {
          const isCollapsed = collapsed.has(section.title);
          return (
            <section key={section.title} style={{ margin: "0 0 6px" }}>
              <button
                type="button"
                aria-expanded={!isCollapsed}
                onClick={() => toggleSection(section.title)}
                style={{ display: "flex", width: "100%", minHeight: 48, alignItems: "center", justifyContent: "space-between", padding: "16px 12px 8px", border: 0, background: "transparent", color: MUTED, fontSize: 13, fontFamily: FONT, cursor: "pointer", boxSizing: "border-box" }}
              >
                <span>{section.title}</span>
                <ChevronDown size={14} aria-hidden style={{ transform: isCollapsed ? "rotate(-90deg)" : "none", transition: "transform .2s ease" }} />
              </button>
              {!isCollapsed && (
                <div style={{ display: "grid", gap: 4 }}>
                  {section.rows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      style={rowMain}
                      aria-label={`Open ${row.name}`}
                      onPointerDown={startPress(row)}
                      onPointerUp={clearPress}
                      onPointerLeave={clearPress}
                      onPointerCancel={clearPress}
                      onClick={() => { if (Date.now() - menuOpenedAt.current < 900) return; showNotice("Preview only — open the normal trial to chat"); }}
                    >
                      <RowAvatar row={row} />
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "flex", minWidth: 0, alignItems: "baseline", gap: 8, lineHeight: 1.3 }}>
                          <strong style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 16, fontWeight: 600 }}>{row.name}</strong>
                          {row.time && <time style={{ flex: "none", fontSize: 13, color: MUTED }}>{row.time}</time>}
                        </span>
                        <span style={{ display: "block", marginTop: 4, color: MUTED, fontSize: 14, lineHeight: 1.45, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.group ? GROUP_MEMBERS.map((m) => m.name).join(" · ") : row.sub}</span>
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {sections.length === 0 && (
          <div style={{ textAlign: "center", color: MUTED, fontSize: 14, padding: "24px 0" }}>No bots match “{query}”</div>
        )}
      </main>

      {/* Bottom bar: measured capsule y766 h66 padding7; star/... 50px, search 52px. */}
      <div style={{ position: "absolute", left: 14, right: 14, bottom: 12, zIndex: appsOpen ? 46 : 35, display: "flex", alignItems: "center", gap: 10, padding: 7, boxSizing: "border-box" }}>
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 4 }}>
          <button type="button" data-lgbtn aria-label="Subscriptions" style={{ ...bottomBtn, cursor: "pointer" }} onClick={() => showNotice("Preview only — subscriptions live in the normal trial")}>
            <SubscriptionStar />
          </button>
          <button type="button" data-lgbtn aria-label="More" style={{ ...bottomBtn, marginLeft: 4, cursor: "pointer" }} onClick={() => { setPlusOpen(false); setAppsOpen((v) => !v); }}>
            <MoreHorizontal size={22} strokeWidth={1.8} />
          </button>
          {appsOpen && (
            <div role="menu" className="lg-hmenu-u" style={{ ...cssGlassMenu, position: "absolute", left: 0, bottom: 62, zIndex: 90, minWidth: 220, padding: 8, borderRadius: 24 }}>
              {[
                { label: "Ceyo Pro", Icon: Crown },
                { label: "Win Pro", Icon: Gift },
                { label: "Gift cards", Icon: Ticket },
              ].map(({ label, Icon }) => (
                <button key={label} type="button" role="menuitem" style={appsMenuBtn} onClick={() => { setAppsOpen(false); showNotice(`${label} — preview only`); }}>
                  <Icon size={17} aria-hidden style={{ color: MUTED, flex: "none" }} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* Hamza (2 Jan): the search bar is real visible glass like
              every other homepage button — a GlassCard pill shell at
              the same measured 52px height/place, with the native
              input inside it; filtering behaviour is unchanged. The
              hybrid surface matches the GlassButtons (star/.../C/+)
              exactly, rim included; a default frosted card looked
              flat next to them. */}
          <div
            className="lg-liquid lg-liquid-static"
            style={{ ...glassFallbackCard, display: "flex", alignItems: "center", gap: 10, height: 52, padding: "0 16px", boxSizing: "border-box", borderRadius: 999 }}
          >
            <Search size={18} aria-hidden style={{ flex: "none", opacity: 0.65 }} />
            <input
              type="text"
              placeholder="Search"
              aria-label="Search bots"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              style={{ width: "100%", minWidth: 0, border: 0, background: "transparent", color: "rgba(255,255,255,.78)", fontSize: 16, fontFamily: "inherit", outline: "none", padding: 0, margin: 0 }}
            />
          </div>
        </div>
      </div>

      {(plusOpen || appsOpen) && (
        <div
          aria-hidden
          onClick={() => { setPlusOpen(false); setAppsOpen(false); }}
          style={{ position: "fixed", inset: 0, zIndex: 44 }}
        />
      )}

      {rowMenu && (
        <>
          <div aria-hidden onClick={() => setRowMenu(null)} style={{ position: "fixed", inset: 0, zIndex: 80 }} />
          <div role="menu" aria-label={rowMenu.row.name} className="lg-hmenu-r" style={{ ...cssGlassMenu, position: "fixed", zIndex: 81, left: Math.max(12, Math.min(rowMenu.x, window.innerWidth - 252)), top: Math.min(rowMenu.y, window.innerHeight - 240), width: 220, padding: 6, borderRadius: 20 }}>
            {[
              { label: "Mark as Read", Icon: MailOpen },
              { label: "Unpin", Icon: PinOff },
            ].map(({ label, Icon }) => (
              <button key={label} type="button" role="menuitem" style={appsMenuBtn} onClick={() => { setRowMenu(null); showNotice(`${label} — preview only`); }}>
                <Icon size={18} aria-hidden style={{ color: "#fff", flex: "none" }} />
                <span>{label}</span>
              </button>
            ))}
            <div style={{ height: 1, background: "rgba(255,255,255,.12)", margin: "5px 10px" }} />
            <button type="button" role="menuitem" style={appsMenuBtn} onClick={() => { setRowMenu(null); showNotice("Archive chat — preview only"); }}>
              <Archive size={18} aria-hidden style={{ color: "#fff", flex: "none" }} />
              <span>Archive chat</span>
            </button>
          </div>
        </>
      )}

      {notice && (
        <div role="status" style={{ position: "absolute", left: "50%", bottom: 96, transform: "translateX(-50%)", zIndex: 60, padding: "9px 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,.16)", background: "rgba(20,20,24,.92)", color: INK, fontSize: 12.5, whiteSpace: "nowrap", boxShadow: "0 12px 32px rgba(0,0,0,.4)" }}>
          {notice}
        </div>
      )}
    </div>
  );
}
