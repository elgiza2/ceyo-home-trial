// TRIAL-ONLY homepage Liquid Glass preview (?lg=home): the approved T155
// homepage design (C avatar top-left, clean circular + top-right, centered
// Ceyo mascot + wordmark, visual discount card, Unassigned/Trading bot
// rows, bottom Search pill) with real WebGL glass ONLY on the floating
// header buttons (+ avatar), the discount card and the search input.
// Bot rows are light CSS glass look-alikes (no per-row canvas, no render
// loop), so this preview measures the lag cost of just those surfaces.
// Props/classes only; the copied kit engine in
// src/components/liquid-glass/ is never edited. Without WebGL2 the kit
// keeps its plain CSS look; prefers-reduced-motion removes transitions.
// Excluded from any production publish; demo rows below mirror the trial
// demo seed data only.
import { useMemo, useState, type CSSProperties } from "react";
import { BadgePercent, Plus } from "lucide-react";
import { GlassButton, GlassCard } from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";

const BG = "#000";

const circleBtn: CSSProperties = {
  width: 44,
  height: 44,
  minWidth: 44,
  minHeight: 44,
  padding: 0,
  borderRadius: "50%",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "none",
};

interface Row {
  id: string;
  name: string;
  sub: string;
  time: string;
  initials: string;
  color: string;
}

// Demo seed rows (same names/descriptions as the ordinary trial demo).
const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: "Unassigned",
    rows: [
      { id: "main", name: "Ceyo", sub: "Your main assistant", time: "now", initials: "C", color: "linear-gradient(145deg,#f43f8e,#7c3aed)" },
      { id: "helper", name: "Helper", sub: "Organizes tasks and replies", time: "", initials: "H", color: "linear-gradient(145deg,#f97316,#dc2626)" },
      { id: "analyst", name: "Analyst", sub: "Research and data analysis", time: "", initials: "A", color: "linear-gradient(145deg,#10b981,#0d9488)" },
    ],
  },
  {
    title: "Trading",
    rows: [
      { id: "group", name: "Trading Lead", sub: "Group · Ceyo, Analyst, Helper", time: "now", initials: "T", color: "linear-gradient(145deg,#3b82f6,#6366f1)" },
    ],
  },
];

const rowCss: CSSProperties = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: 12,
  minHeight: 72,
  padding: "10px 14px",
  borderRadius: 20,
  border: "1px solid rgba(255,255,255,.12)",
  background: "rgba(255,255,255,.06)",
  backdropFilter: "blur(14px) saturate(1.3)",
  WebkitBackdropFilter: "blur(14px) saturate(1.3)",
  color: "#fff",
  cursor: "pointer",
  textAlign: "left",
  boxSizing: "border-box",
};

export function LiquidGlassHome() {
  const [query, setQuery] = useState("");
  const [plusOpen, setPlusOpen] = useState(false);
  const [notice, setNotice] = useState("");

  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 2000);
  };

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
            height: "100dvh",
            color: "#fff",
            position: "relative",
            overflow: "hidden",
            background: BG,
            fontFamily: "inherit",
            display: "flex",
            flexDirection: "column",
            maxWidth: 430,
            margin: "0 auto",
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          <style>{"@media (prefers-reduced-motion: reduce){ .lg-home, .lg-home * { transition: none !important; } }"}</style>

          {/* Header preserves T155 literally: C avatar top-left, clean
              circular + top-right, centered Ceyo mascot + wordmark. Real
              glass only on the two header buttons. */}
          <header style={{ position: "relative", padding: "14px 16px 4px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
              <GlassButton aria-label="Profile" style={circleBtn} onClick={() => showNotice("Preview only — profile lives in the normal trial")}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: "50%",
                    background: "linear-gradient(145deg,#f43f8e,#7c3aed)",
                    display: "grid",
                    placeItems: "center",
                    fontSize: 13,
                    fontWeight: 800,
                    color: "#fff",
                  }}
                >
                  C
                </span>
              </GlassButton>
              <div style={{ position: "relative" }}>
                <GlassButton aria-label="New" style={circleBtn} onClick={() => setPlusOpen((v) => !v)}>
                  <Plus size={22} />
                </GlassButton>
                {plusOpen && (
                  <div
                    role="menu"
                    style={{
                      position: "absolute",
                      top: 52,
                      right: 0,
                      zIndex: 50,
                      width: 190,
                      borderRadius: 18,
                      border: "1px solid rgba(255,255,255,.14)",
                      background: "rgba(20,20,24,.94)",
                      boxShadow: "0 18px 40px rgba(0,0,0,.5)",
                      padding: 6,
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    {["New Bot", "New Group"].map((label) => (
                      <button
                        key={label}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setPlusOpen(false);
                          showNotice(`${label} — preview only`);
                        }}
                        style={{
                          minHeight: 44,
                          padding: "0 14px",
                          borderRadius: 12,
                          border: 0,
                          background: "transparent",
                          color: "#fff",
                          fontSize: 14.5,
                          textAlign: "left",
                          cursor: "pointer",
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Centered mascot + wordmark */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, marginTop: -44, pointerEvents: "none" }}>
              <span
                aria-hidden
                style={{
                  width: 46,
                  height: 46,
                  borderRadius: 16,
                  background: "linear-gradient(150deg,#ff9a3d,#f43f8e)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 6,
                  boxShadow: "0 10px 28px rgba(244,63,142,.35)",
                }}
              >
                <i style={{ width: 5, height: 9, borderRadius: 99, background: "#2b0a1a", display: "block" }} />
                <i style={{ width: 5, height: 9, borderRadius: 99, background: "#2b0a1a", display: "block" }} />
              </span>
              <span style={{ fontSize: 20, fontWeight: 800, letterSpacing: "-0.01em" }}>Ceyo</span>
            </div>
          </header>

          <main
            style={{
              flex: 1,
              overflowY: "auto",
              position: "relative",
              padding: "12px 16px 118px",
              display: "flex",
              flexDirection: "column",
              gap: 18,
              boxSizing: "border-box",
            }}
          >
            {/* Visual-only discount card (no percentage, no terms, no price
                changes) — real glass surface. */}
            <GlassCard
              className="rounded-3xl"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                minHeight: 72,
                padding: "12px 16px",
                cursor: "pointer",
                background: "linear-gradient(120deg, rgba(124,58,237,.55), rgba(244,63,142,.45))",
              }}
              onClick={() => showNotice("Offer details coming soon")}
            >
              <BadgePercent size={26} aria-hidden />
              <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                <span style={{ fontSize: 15.5, fontWeight: 700 }}>Big discount offer</span>
                <span style={{ fontSize: 12.5, color: "rgba(255,255,255,.75)" }}>Offer details coming soon</span>
              </span>
            </GlassCard>

            {sections.map((section) => (
              <section key={section.title} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "rgba(255,255,255,.55)" }}>{section.title}</h2>
                {section.rows.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    style={rowCss}
                    aria-label={`Open ${row.name}`}
                    onClick={() => showNotice("Preview only — open the normal trial to chat")}
                  >
                    <span
                      aria-hidden
                      style={{
                        width: 46,
                        height: 46,
                        borderRadius: "50%",
                        background: row.color,
                        display: "grid",
                        placeItems: "center",
                        fontSize: 16,
                        fontWeight: 800,
                        color: "#fff",
                        flex: "none",
                      }}
                    >
                      {row.initials}
                    </span>
                    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
                      <span style={{ fontSize: 15.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.name}</span>
                      <span style={{ fontSize: 13, color: "rgba(255,255,255,.6)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{row.sub}</span>
                    </span>
                    {row.time && <span style={{ fontSize: 11.5, color: "rgba(255,255,255,.45)", flex: "none" }}>{row.time}</span>}
                  </button>
                ))}
              </section>
            ))}

            {sections.length === 0 && (
              <div style={{ textAlign: "center", color: "rgba(255,255,255,.55)", fontSize: 14, padding: "24px 0" }}>No bots match “{query}”</div>
            )}
          </main>

          {/* Bottom-fixed search: real glass only on the input box. */}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              insetInlineStart: 0,
              insetInlineEnd: 0,
              zIndex: 40,
              padding: "10px 16px 16px",
              boxSizing: "border-box",
            }}
          >
            <GlassInput
              placeholder="Search"
              aria-label="Search bots"
              value={query}
              onValueChange={(v: string) => setQuery(v)}
              clearable={false}
            />
          </div>

          {notice && (
            <div
              role="status"
              style={{
                position: "absolute",
                left: "50%",
                bottom: 96,
                transform: "translateX(-50%)",
                zIndex: 60,
                padding: "9px 14px",
                borderRadius: 999,
                border: "1px solid rgba(255,255,255,.16)",
                background: "rgba(20,20,24,.92)",
                color: "#fff",
                fontSize: 12.5,
                whiteSpace: "nowrap",
                boxShadow: "0 12px 32px rgba(0,0,0,.4)",
              }}
            >
              {notice}
            </div>
          )}
        </div>
      );
    }
