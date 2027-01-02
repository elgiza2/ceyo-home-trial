// TRIAL-ONLY lightweight Liquid Glass preview (?lg=lite): clean CSS glass
// ONLY on the floating chat header (back button, bot-name pill with its
// icon, pink gift button, ... menu), the attach menu and the chat input
// box. No WebGL engine and no canvases anywhere in this preview (2 Jan
// 2027 rework): the per-button engine cost plus its late first frame was
// the lag/solid-black report on the real phone, so every surface now
// paints its final translucent glass from frame one with plain CSS
// (translucent fill, blur, 1px rim, inset highlight — the surface IS the
// button, same size/position/radius, nothing extending beyond it).
// Excluded from any production publish; demo messages are preview only.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Ellipsis, Gift, Plus, ArrowUp, ImagePlus, FileUp, Camera, Search, Trash2, UserRound } from "lucide-react";

interface Msg {
  id: number;
  from: "me" | "bot";
  text: string;
}

const INITIAL_MSGS: Msg[] = [
  { id: 1, from: "bot", text: "أهلًا يا حمزة، أيوة معاك. دي المعاينة الخفيفة: الزجاج الحقيقي في الهيدر ومربع الإدخال بس." },
  { id: 2, from: "me", text: "تمام، جرّبنا الشكل الكامل. شوف الخفيف ده بقى من غير لاج." },
  { id: 3, from: "bot", text: "جاهز — الفقاعات هنا CSS خفيف بنفس الشكل، من غير ما نلمس الإنتاج." },
  { id: 4, from: "me", text: "حلو، كمّل بقى ونشوف السرعة في السكرول والإرسال." },
  { id: 5, from: "bot", text: "يلا بينا — اسكرول لفوق وتحت براحتك: ورا الهيدر ومربع الإدخال خلفية سودا ثابتة، فالزجاج نضيف من غير تشويه." },
  { id: 6, from: "me", text: "ممتاز، والهدية الوردية فوق زي ما هي؟" },
  { id: 7, from: "bot", text: "أيوة، الهدية وزر الرجوع وكبسولة اسم البوت بأيقونته — دول بس اللي زجاج حقيقي هنا." },
  { id: 8, from: "me", text: "تمام، ابعت رد كامل بقى وأشوف الستريمينج." },
];

const REPLIES = [
  "تمام يا حمزة، وصلتني رسالتك. دي المعاينة الخفيفة — الزجاج الحقيقي في الهيدر ومربع الإدخال بس، والباقي CSS خفيف.",
  "حلو أوي. جرّب تسكرول وتشوف النصوص وهي بتعدي تحت الهيدر ومربع الإدخال الثابت تحت.",
  "ماشي، كمّلت. لو الشكل ده عجبك من غير لاج، ننقله للإنتاج بعد موافقتك الصريحة بس.",
];

// Hamza: pure black chat page; colour/glass live only on the button and
// input surfaces, never as page gradients behind the conversation.
const BG = "#000";

// First-paint glass fallback (fixcheck5): the real WebGL glass only takes
// over once the shared engine has compiled and each surface has drawn its
// first frame, so on a cold load the hosts sit on their plain CSS look for
// a moment. The stock kit fallbacks are light-tinted classes that read as
// empty dark blobs (and dark text) on this black page until then -- that gap
// is the "glass takes time to load" Hamza sees. These inline styles paint
// the final dark-glass signature from the first frame instead: translucent
// bright rim, top highlight, soft shadow, blurred backdrop. When the kit
// sets data-glass-ready its CSS forces these transparent !important, and the
// transition below turns that swap into a short crossfade over the canvas
// that has just drawn underneath. Same size/edge/position throughout.
const glassFallbackCommon: CSSProperties = {
  color: "#fff",
  border: "1px solid rgba(255,255,255,.38)",
  overflow: "hidden",
  isolation: "isolate",
  backdropFilter: "blur(16px) saturate(1.5)",
  WebkitBackdropFilter: "blur(16px) saturate(1.5)",
  transition: "transform .16s cubic-bezier(.05,.7,.1,1)",
};

const glassFallbackBtn: CSSProperties = {
  ...glassFallbackCommon,
  background: "linear-gradient(145deg, rgba(255,255,255,.20), rgba(255,255,255,.07))",
  boxShadow:
    "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 1px rgba(255,255,255,.08), 0 4px 14px rgba(0,0,0,.22)",
};

const glassFallbackCard: CSSProperties = {
  ...glassFallbackCommon,
  background: "linear-gradient(145deg, rgba(255,255,255,.16), rgba(255,255,255,.06))",
  boxShadow:
    "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 1px rgba(255,255,255,.08), 0 4px 14px rgba(0,0,0,.20)",
};

// Menu surface: same clean glass language, a touch denser so rows stay
// readable over any bubble passing behind. Lightweight CSS only.
const cssGlassMenu: CSSProperties = {
  color: "#fff",
  border: "1px solid rgba(255,255,255,.24)",
  borderRadius: 20,
  background: "linear-gradient(160deg, rgba(46,46,54,.80), rgba(22,22,27,.78))",
  backdropFilter: "blur(20px) saturate(1.45)",
  WebkitBackdropFilter: "blur(20px) saturate(1.45)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.28), 0 18px 44px rgba(0,0,0,.50)",
};

const circleBtn: CSSProperties = {
  ...glassFallbackBtn,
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

const cssCircleBtn: CSSProperties = {
  ...circleBtn,
  border: "1px solid rgba(255,255,255,.38)",
  background: "linear-gradient(145deg, rgba(255,255,255,.20), rgba(255,255,255,.07))",
  backdropFilter: "blur(16px) saturate(1.5)",
  WebkitBackdropFilter: "blur(16px) saturate(1.5)",
  color: "#fff",
  cursor: "pointer",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,.5), inset 0 -1px 1px rgba(255,255,255,.08), 0 4px 14px rgba(0,0,0,.22)",
  overflow: "hidden",
  isolation: "isolate",
  transition: "transform .16s cubic-bezier(.05,.7,.1,1), border-color .15s cubic-bezier(.31,.94,.34,1), background-color .15s cubic-bezier(.31,.94,.34,1), opacity .15s cubic-bezier(.31,.94,.34,1)",
};

// Long unspaced words/links (e.g. pasted URLs) must break and wrap
// inside the bubble padding: overflowWrap anywhere + minWidth 0 on the
// bubble and its text, so flex min-content can never push text outside
// the bubble or stretch it off-screen. Arabic prose wrapping at spaces
// is unchanged; LTR link runs keep their direction.
const botBubble: CSSProperties = {
  minWidth: 0,
  overflowWrap: "anywhere",
  background: "#2563eb",
  backgroundImage: "none",
  color: "#fff",
  border: "1px solid rgba(37,99,235,.9)",
  borderRadius: 22,
  boxShadow: "0 8px 24px rgba(0,0,0,.25)",
  padding: 12,
};

// Hamza: composer never becomes an egg — autogrow stops at this content
// height and long text scrolls inside the box instead.
const TA_MAX_H = 96;

// Hamza (2 Jan): messages must PASS OVER the floating glass when
// scrolling — a bubble travels behind the header buttons and the
// composer glass and emerges on the other side. So the scroller
// runs the FULL height of the screen behind both floating rows:
// no clip margins at the glass edges, no gradient overlay, no
// backing rectangle, no border under either row. The glass stays
// floating above the content with its own material; a bubble
// behind it shows through the glass's natural refraction and
// continues out the other side. HEADER_GLASS_H / composerInset
// below are only resting padding: at scroll rest the first/last
// message clears its floating row, while mid-scroll bubbles are
// free to pass behind the glass (header glass bottom is 56px =
// 12px pad + 44px buttons; composer inset is 14px bottom pad +
// the input row, growing with the capped textarea and reply chip).
const HEADER_GLASS_H = 56;
const COMPOSER_PAD_BOTTOM = 14;
const COMPOSER_ROW_MIN_H = 52;

export function LiquidGlassLite() {
  const [msgs, setMsgs] = useState<Msg[]>(INITIAL_MSGS);
  const [composer, setComposer] = useState("");
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [streamText, setStreamText] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [dotsOpen, setDotsOpen] = useState(false);
  const [plusPressed, setPlusPressed] = useState(false);
  const [multiline, setMultiline] = useState(false);
  const [taH, setTaH] = useState(24);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const replyIdx = useRef(0);
  const msgId = useRef(100);
  const scrollRef = useRef<HTMLDivElement>(null);
  const noticeTimer = useRef<number | null>(null);

  const showNotice = (text: string) => {
    setNotice(text);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 1800);
  };

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, streamText]);

  // Capped autogrow: height follows content up to TA_MAX_H, then the
  // textarea scrolls internally (caret kept at the end while typing).
  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    const sh = ta.scrollHeight;
    const h = Math.min(sh, TA_MAX_H);
    ta.style.height = `${h}px`;
    setTaH(h);
    ta.style.overflowY = sh > TA_MAX_H ? "auto" : "hidden";
    setMultiline(sh > 30);
    if (sh > TA_MAX_H && document.activeElement === ta && ta.selectionStart === ta.value.length) {
      ta.scrollTop = ta.scrollHeight;
    }
  }, [composer]);

  const sendMsg = () => {
    const text = composer.trim();
    if (!text || streamText !== null) return;
    const mine: Msg = { id: ++msgId.current, text: replyTo ? `↩ ${text}` : text, from: "me" };
    setMsgs((m) => [...m, mine]);
    setComposer("");
    setReplyTo(null);
    setAttachOpen(false);
    const full = REPLIES[replyIdx.current % REPLIES.length];
    replyIdx.current += 1;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      window.setTimeout(() => setMsgs((m) => [...m, { id: ++msgId.current, from: "bot", text: full }]), 250);
      return;
    }
    window.setTimeout(() => {
      const chars = Array.from(full);
      setStreamText("");
      const t0 = performance.now();
      const stepStream = (t: number) => {
        const i = Math.min(chars.length, Math.floor(((t - t0) / 1000) * 90));
        setStreamText(chars.slice(0, i).join(""));
        if (i >= chars.length) {
          setStreamText(null);
          setMsgs((m) => [...m, { id: ++msgId.current, from: "bot", text: full }]);
          return;
        }
        requestAnimationFrame(stepStream);
      };
      requestAnimationFrame(stepStream);
    }, 350);
  };

  const hasText = composer.trim().length > 0;

  // Resting space at the bottom of the full-height scroller so the
  // last message rests clear above the composer glass row (14px
  // container bottom padding + input row), following the capped
  // textarea growth and the reply chip. Mid-scroll, bubbles pass
  // behind the composer glass freely — this is padding inside the
  // scroller, not a clip of its viewport.
  const composerInset =
    COMPOSER_PAD_BOTTOM +
    Math.max(COMPOSER_ROW_MIN_H, taH + 28) +
    (replyTo ? 48 : 0);

  return (
    <div
      dir="rtl"
      lang="ar"
      className="lg-lite"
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
      <style>{"@media (prefers-reduced-motion: reduce){ .lg-lite, .lg-lite * { transition: none !important; animation: none !important; } } .lg-lite .lg-plus:active{ transform: scale(.94); border-color: rgba(255,255,255,.5) !important; background: rgba(255,255,255,.16) !important; } .lg-lite .lg-plus[data-open=\"true\"]{ border-color: rgba(255,255,255,.45) !important; background: rgba(255,255,255,.15) !important; } @keyframes lg-menu-up{from{opacity:0;transform:translateY(10px) scale(.92)}to{opacity:1;transform:none}} @keyframes lg-menu-down{from{opacity:0;transform:translateY(-8px) scale(.92)}to{opacity:1;transform:none}} .lg-lite .lg-menu-up{animation:lg-menu-up .26s cubic-bezier(.05,.7,.1,1) both;transform-origin:bottom left} .lg-lite .lg-menu-down{animation:lg-menu-down .26s cubic-bezier(.05,.7,.1,1) both;transform-origin:top left} .lg-lite header button:active,.lg-lite .lg-composer-row button:active{transform:scale(.94)} @keyframes lg-icon-in{ from{ opacity:.3; transform:scale(.7);} to{ opacity:1; transform:scale(1);} } .lg-lite .lg-icon-in{ display:inline-flex; align-items:center; justify-content:center; width:20px; height:20px; animation: lg-icon-in .16s cubic-bezier(.05,.7,.1,1); } .lg-lite textarea.lg-ta{ scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.25) transparent; } html:root .lg-lite .lg-liquid{border:1px solid rgba(255,255,255,.38)!important} .lg-liquid,.lg-home [data-lgbtn]{position:relative;overflow:hidden;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -10px 16px rgba(255,255,255,.06),inset 1px 0 0 rgba(255,255,255,.1),inset -1px 0 0 rgba(255,255,255,.06),0 4px 14px rgba(0,0,0,.22)!important;transition:transform .28s cubic-bezier(.34,1.4,.64,1),border-color .15s cubic-bezier(.31,.94,.34,1),background-color .15s cubic-bezier(.31,.94,.34,1),opacity .15s cubic-bezier(.31,.94,.34,1)!important} .lg-liquid:active,.lg-home [data-lgbtn]:active{transform:scale(.94)} .lg-liquid-static:active{transform:none!important} .lg-liquid::before,.lg-home [data-lgbtn]::before{content:'';position:absolute;top:-12%;bottom:-12%;left:0;width:45%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16) 45%,rgba(255,255,255,.04) 62%,transparent);transform:translateX(-170%) skewX(-14deg);animation:lg-sheen 5.4s cubic-bezier(.4,0,.2,1) infinite;pointer-events:none;opacity:.55} .lg-liquid::after,.lg-home [data-lgbtn]::after{content:'';position:absolute;inset:0;background:radial-gradient(120% 90% at 28% 16%,rgba(255,255,255,.17),rgba(255,255,255,.05) 42%,transparent 62%);animation:lg-drift 8s ease-in-out infinite alternate;pointer-events:none} .lg-liquid:active::before,.lg-home [data-lgbtn]:active::before{opacity:1} @keyframes lg-sheen{0%{transform:translateX(-170%) skewX(-14deg)}38%{transform:translateX(340%) skewX(-14deg)}100%{transform:translateX(340%) skewX(-14deg)}} @keyframes lg-drift{from{transform:translate3d(-3%,-5%,0) scale(1.03)}to{transform:translate3d(4%,6%,0) scale(1.06)}} @keyframes lg-spec{from{transform:translate3d(-4%,-6%,0) scale(1.03)}to{transform:translate3d(5%,8%,0) scale(1.07)}} @supports (animation-timeline:scroll()){.lg-liquid::after,.lg-home [data-lgbtn]::after{animation:lg-spec linear both;animation-timeline:scroll(nearest block)}} "}</style>

      {/* Floating transparent header: no background/borders on the bar
          itself. Segmented group at the start: back piece + bot pill
          adjacent at the same 44px height with a small clean gap
          (separate glass pieces, not one merged surface, not apart).
          Clean CSS glass on back, bot pill, gift, dots, input, send —
          final from frame one, no engine canvas behind any of them. */}
      {/* No overlay of any kind under the header: no gradient, no
          backing, no border, and NO clip. The scroller runs the
          full height behind this row; bubbles pass behind the
          glass buttons/pill and emerge below them. */}


      <div
        style={{
          position: "absolute",
          top: 0,
          insetInlineStart: 0,
          insetInlineEnd: 0,
          zIndex: 40,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 14px",
          pointerEvents: "none",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flexShrink: 1 }}><div style={{ pointerEvents: "auto", flex: "none" }}>
          <button type="button" aria-label="رجوع" className="lg-liquid" style={{ ...circleBtn, cursor: "pointer" }} onClick={() => showNotice("دي معاينة الشات بس")}>
            <ArrowRight size={20} />
          </button>
        </div>
        <div style={{ pointerEvents: "auto", display: "flex", minWidth: 0, flexShrink: 1 }}>
          <button
            type="button"
            aria-label="فتح بروفايل سيو" className="lg-liquid"
            onClick={() => showNotice("بروفايل البوت للعرض فقط في المعاينة")}
            style={{ ...glassFallbackCard, display: "flex", alignItems: "center", gap: 8, padding: "5px 13px 5px 6px", height: 44, borderRadius: 999, cursor: "pointer", fontFamily: "inherit", textAlign: "start" }}
          >
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                background: "linear-gradient(145deg,#f43f8e,#7c3aed)",
                display: "grid",
                placeItems: "center",
                fontSize: 14,
                fontWeight: 800,
                color: "#fff",
                flex: "none",
              }}
            >
              C
            </span>
            <span style={{ fontSize: 15, fontWeight: 700, background: "none", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>سيو · Ceyo</span>
          </button>
        </div></div><div style={{ flex: 1 }} />
        <div style={{ pointerEvents: "auto", display: "flex", gap: 8, position: "relative" }}>
          <button type="button" aria-label="هدية" className="lg-liquid" style={{ ...circleBtn, cursor: "pointer" }} onClick={() => showNotice("عرض التخفيض الكبير — التفاصيل قريب")}>
            <Gift size={21} color="#f43f8e" strokeWidth={2.2} />
          </button>
          <button type="button" aria-label="خيارات الشات" aria-haspopup="menu" aria-expanded={dotsOpen} className="lg-liquid" style={cssCircleBtn} onClick={() => setDotsOpen((v) => !v)}>
            <Ellipsis size={20} />
          </button>
          {dotsOpen && <div aria-hidden onClick={() => setDotsOpen(false)} style={{ position: "fixed", inset: 0, zIndex: 44 }} />}
          {dotsOpen && (
            <div role="menu" aria-label="خيارات الشات" className="lg-menu-down" style={{ ...cssGlassMenu, position: "absolute", top: 56, left: 0, zIndex: 90, minWidth: 220, padding: 6 }}>
              {[
                { label: "عرض البروفايل", Icon: UserRound, danger: false },
                { label: "دوّر في الشات", Icon: Search, danger: false },
                { label: "حذف", Icon: Trash2, danger: true },
              ].map(({ label, Icon, danger }) => (
                <button
                  key={label}
                  type="button"
                  role="menuitem"
                  style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: "11px 12px", borderRadius: 12, border: 0, background: "transparent", color: danger ? "#f08a80" : "#fff", fontSize: 14.5, fontFamily: "inherit", textAlign: "start", cursor: "pointer" }}
                  onClick={() => { setDotsOpen(false); showNotice(`${label} — للعرض فقط في المعاينة`); }}
                >
                  <Icon size={18} aria-hidden style={{ color: danger ? "#f08a80" : "rgba(255,255,255,.75)", flex: "none" }} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <main
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          position: "relative",
          zIndex: 10,
          paddingTop: HEADER_GLASS_H + 14,
          paddingBottom: composerInset + 14,
          paddingInline: 14,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          width: "100%",
          maxWidth: 430,
          marginInlineStart: "auto",
          marginInlineEnd: "auto",
          boxSizing: "border-box",
        }}
      >
        <div style={{ textAlign: "center", fontSize: 11.5, color: "rgba(255,255,255,.5)" }}>اليوم</div>
        {msgs.map((m) =>
          m.from === "me" ? (
            <div
              key={m.id}
              style={{ alignSelf: "flex-end", maxWidth: "82%", minWidth: 0, overflowWrap: "anywhere", background: "#db2777", border: "1px solid #db2777", color: "#fff", borderRadius: 20, padding: "10px 14px", fontSize: 14.5, lineHeight: 1.55, boxShadow: "none" }}
            >
              {m.text}
            </div>
          ) : (
            <div key={m.id} style={{ alignSelf: "flex-start", maxWidth: "86%", minWidth: 0 }}>
              <div style={botBubble}>
                <div style={{ fontSize: 14.5, lineHeight: 1.55, minWidth: 0, overflowWrap: "anywhere" }}>{m.text}</div>
              </div>
            </div>
          ),
        )}
        {streamText !== null && (
          <div style={{ alignSelf: "flex-start", maxWidth: "86%", minWidth: 0 }}>
            <div style={botBubble}>
              <div style={{ fontSize: 14.5, lineHeight: 1.55, minWidth: 0, overflowWrap: "anywhere" }}>
                {streamText}
                <span aria-hidden style={{ display: "inline-block", width: 2, height: 16, borderRadius: 1, background: "rgba(255,255,255,.85)", marginInlineStart: 2, verticalAlign: -3 }} />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* No overlay of any kind behind the composer either: no
          gradient, no backing, no border, and NO clip. The
          full-height scroller runs behind this row; bubbles pass
          behind the input glass and emerge above it. */}


      {/* Bottom-fixed composer: clean CSS glass only on the input box;
          attach and send are the same CSS glass circles. */}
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
        {/* No background/border strip under the composer itself: only
            the + button, the input glass and the voice/send glass sit
            here. There is no overlay behind this container either —
            the full-height scroller runs behind it, so bubbles pass
            behind the glass and emerge above it. */}
        {replyTo && (
          <div
            style={{
              borderRadius: 999,
              border: "1px solid rgba(255,255,255,.14)",
              background: "rgba(255,255,255,.07)",
              backdropFilter: "blur(14px) saturate(1.35)",
              WebkitBackdropFilter: "blur(14px) saturate(1.35)",
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 8px 6px 12px",
              fontSize: 12.5,
            }}
          >
            <span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: "rgba(255,255,255,.8)" }}>
              رد على: {replyTo.text}
            </span>
            <button
              type="button"
              aria-label="إلغاء الرد"
              onClick={() => setReplyTo(null)}
              style={{ width: 28, height: 28, minWidth: 28, minHeight: 28, borderRadius: "50%", border: 0, background: "rgba(255,255,255,.12)", color: "#fff", display: "grid", placeItems: "center", cursor: "pointer", flex: "none" }}
            >
              ×
            </button>
          </div>
        )}
        <div dir="ltr" className="lg-composer-row" style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
          {attachOpen && (
            <div
              aria-hidden
              onClick={() => setAttachOpen(false)}
              style={{ position: "fixed", inset: 0, zIndex: 69 }}
            />
          )}
          <div style={{ position: "relative", zIndex: 70, flex: "none" }}>
            <button
              type="button"
              aria-label="إرفاق"
              aria-haspopup="menu"
              aria-expanded={attachOpen}
              data-open={attachOpen}
              className="lg-plus lg-liquid"
              style={plusPressed ? { ...cssCircleBtn, transform: "scale(.94)", borderColor: "rgba(255,255,255,.5)", background: "rgba(255,255,255,.16)" } : cssCircleBtn}
              onPointerDown={() => setPlusPressed(true)}
              onPointerUp={() => setPlusPressed(false)}
              onPointerLeave={() => setPlusPressed(false)}
              onPointerCancel={() => setPlusPressed(false)}
              onClick={() => setAttachOpen((v) => !v)}
            >
              <Plus size={22} />
            </button>
            {attachOpen && (
              <div
                role="menu"
                aria-label="خيارات الإرفاق"
                className="lg-menu-up"
                style={{ ...cssGlassMenu, position: "absolute", bottom: 54, left: 0, zIndex: 70, minWidth: 196, padding: 6 }}
              >
                {[
                  { label: "صورة", Icon: ImagePlus },
                  { label: "ملف", Icon: FileUp },
                  { label: "كاميرا", Icon: Camera },
                ].map(({ label, Icon }) => (
                  <button
                    key={label}
                    type="button"
                    role="menuitem"
                    style={{ display: "flex", width: "100%", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, border: 0, background: "transparent", color: "#fff", fontSize: 14, fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}
                    onClick={() => { setAttachOpen(false); showNotice(`${label} — للعرض فقط في المعاينة`); }}
                  >
                    <Icon size={18} aria-hidden />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* CSS glass shell around a real textarea: pill radius while
                single-line, 24px radius once multiline — capped growth
                with internal scroll, never an egg over the messages. */}
            <div
              className="lg-liquid lg-liquid-static"
              style={{ ...glassFallbackCard, display: "flex", alignItems: multiline ? "flex-start" : "center", padding: "10px 16px", minHeight: 44, boxSizing: "border-box", borderRadius: multiline ? 24 : 999 }}
            >
              <textarea
                ref={taRef}
                className="lg-ta w-full outline-none placeholder:text-white/40"
                aria-label="رسالتك إلى Ceyo"
                placeholder="Ask Ceyo…"
                value={composer}
                rows={1}
                onChange={(e) => setComposer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMsg();
                  }
                }}
                style={{ border: 0, background: "transparent", color: "#fff", fontSize: 16, lineHeight: 1.45, padding: 0, margin: 0, resize: "none", height: 24, maxHeight: TA_MAX_H, overflowY: "hidden", fontFamily: "inherit", display: "block" }}
              />
            </div>
          </div>
          <button
            type="button"
            aria-label={hasText ? "إرسال" : "رسالة صوتية"}
            className="lg-liquid"
            style={{ ...circleBtn, cursor: "pointer" }}
            onClick={hasText ? sendMsg : () => showNotice("الرسالة الصوتية للعرض فقط في المعاينة")}
          >
            {/* Exactly one icon at a time on the same fixed surface:
                waveform when empty, ArrowUp when text — keyed swap, no
                stacked crossfade ghost underneath. */}
            <span key={hasText ? "send" : "voice"} className="lg-icon-in" aria-hidden>
              {hasText ? (
                <ArrowUp size={18} />
              ) : (
                <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2 }}>
                  <i style={{ width: 2, height: 8, borderRadius: 99, background: "currentColor", display: "block", flex: "none" }} />
                  <i style={{ width: 2, height: 15, borderRadius: 99, background: "currentColor", display: "block", flex: "none" }} />
                  <i style={{ width: 2, height: 11, borderRadius: 99, background: "currentColor", display: "block", flex: "none" }} />
                  <i style={{ width: 2, height: 6, borderRadius: 99, background: "currentColor", display: "block", flex: "none" }} />
                </span>
              )}
            </span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          style={{
            position: "absolute",
            left: "50%",
            bottom: 104,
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
