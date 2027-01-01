// TRIAL-ONLY lightweight Liquid Glass preview (?lg=lite): real WebGL glass
// ONLY on the floating chat header (back button, bot-name pill with its
// icon, pink gift button) and the chat input box. Every other surface
// (bubbles, attach/send buttons, toast) is a light CSS look-alike with no
// WebGL renderer and no continuous render loop, so this preview measures
// the lag cost of just the elements Hamza picked. Props/classes only; the
// copied kit engine in src/components/liquid-glass/ is never edited.
// Without WebGL2 the kit keeps its plain CSS look; with
// prefers-reduced-motion the kit springs stand still and the reply
// appears in full instead of streaming. Excluded from any production
// publish; demo messages below are preview content only.
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight, Ellipsis, Gift, Plus, ArrowUp } from "lucide-react";
import { GlassButton, GlassCard } from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";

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
  { id: 5, from: "bot", text: "يلا بينا — اسكرول لفوق وتحت، النصوص بتعدي تحت الهيدر العائم، ومربع الإدخال ثابت تحت." },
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

const cssCircleBtn: CSSProperties = {
  ...circleBtn,
  border: "1px solid rgba(255,255,255,.16)",
  background: "rgba(255,255,255,.08)",
  backdropFilter: "blur(14px) saturate(1.35)",
  WebkitBackdropFilter: "blur(14px) saturate(1.35)",
  color: "#fff",
  cursor: "pointer",
  boxShadow: "0 8px 24px rgba(0,0,0,.28)",
};

const botBubble: CSSProperties = {
  background: "rgba(255,255,255,.07)",
  border: "1px solid rgba(255,255,255,.14)",
  borderRadius: 22,
  boxShadow: "0 12px 32px rgba(0,0,0,.28)",
  padding: 12,
};

export function LiquidGlassLite() {
  const [msgs, setMsgs] = useState<Msg[]>(INITIAL_MSGS);
  const [composer, setComposer] = useState("");
  const [replyTo, setReplyTo] = useState<Msg | null>(null);
  const [streamText, setStreamText] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  const hasText = composer.trim().length > 0;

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
      <style>{"@media (prefers-reduced-motion: reduce){ .lg-lite, .lg-lite * { transition: none !important; } }"}</style>

      {/* Floating transparent header: no background/borders on the bar
          itself. Segmented group at the start: back piece + bot pill
          adjacent at the same 44px height with a small clean gap
          (separate glass pieces, not one merged surface, not apart).
          Real WebGL glass only on back, bot pill, gift, input, send. */}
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
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}><div style={{ pointerEvents: "auto" }}>
          <GlassButton aria-label="رجوع" style={circleBtn} onClick={() => showNotice("دي معاينة الشات بس")}>
            <ArrowRight size={20} />
          </GlassButton>
        </div>
        <div style={{ pointerEvents: "auto", display: "flex" }}>
          <GlassCard
            className="rounded-full"
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 13px 5px 6px", height: 44 }}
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
            <span style={{ fontSize: 15, fontWeight: 700, background: "none" }}>سيو · Ceyo</span>
          </GlassCard>
        </div></div><div style={{ flex: 1 }} />
        <div style={{ pointerEvents: "auto", display: "flex", gap: 8 }}>
          <GlassButton aria-label="هدية" style={circleBtn} onClick={() => showNotice("عرض التخفيض الكبير — التفاصيل قريب")}>
            <Gift size={21} color="#f43f8e" strokeWidth={2.2} />
          </GlassButton>
          <button type="button" aria-label="خيارات الشات" style={cssCircleBtn} onClick={() => showNotice("خيارات الشات للعرض فقط")}>
            <Ellipsis size={20} />
          </button>
        </div>
      </div>

      <main
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          position: "relative",
          zIndex: 10,
          paddingTop: 76,
          paddingBottom: 118,
          paddingInline: 14,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          width: "100%",
          maxWidth: 430,
          margin: "0 auto",
          boxSizing: "border-box",
        }}
      >
        <div style={{ textAlign: "center", fontSize: 11.5, color: "rgba(255,255,255,.5)" }}>اليوم</div>
        {msgs.map((m) =>
          m.from === "me" ? (
            <div
              key={m.id}
              style={{ alignSelf: "flex-end", maxWidth: "82%", background: "rgba(255,255,255,.16)", border: "1px solid rgba(255,255,255,.16)", color: "#fff", borderRadius: 20, padding: "10px 14px", fontSize: 14.5, lineHeight: 1.55 }}
            >
              {m.text}
            </div>
          ) : (
            <div key={m.id} style={{ alignSelf: "flex-start", maxWidth: "86%" }}>
              <div style={botBubble}>
                <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>{m.text}</div>
              </div>
              <div style={{ display: "flex", gap: 6, marginTop: 6, alignItems: "center" }}>
                <button
                  type="button"
                  aria-label="رد"
                  onClick={() => setReplyTo(m)}
                  style={{ minHeight: 28, padding: "4px 12px", borderRadius: 999, border: "1px solid rgba(255,255,255,.16)", background: "rgba(255,255,255,.07)", color: "#fff", fontSize: 12, cursor: "pointer" }}
                >
                  رد
                </button>
              </div>
            </div>
          ),
        )}
        {streamText !== null && (
          <div style={{ alignSelf: "flex-start", maxWidth: "86%" }}>
            <div style={botBubble}>
              <div style={{ fontSize: 14.5, lineHeight: 1.55 }}>
                {streamText}
                <span aria-hidden style={{ display: "inline-block", width: 2, height: 16, borderRadius: 1, background: "rgba(255,255,255,.85)", marginInlineStart: 2, verticalAlign: -3 }} />
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Bottom-fixed composer: real WebGL glass only on the input box;
          attach and send are plain CSS circles. */}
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
        <div dir="ltr" style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button type="button" aria-label="إرفاق" style={cssCircleBtn} onClick={() => showNotice("الإرفاق للعرض فقط")}>
            <Plus size={22} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <GlassInput
              placeholder="Ask Ceyo…"
              aria-label="رسالتك إلى Ceyo"
              value={composer}
              onValueChange={(v: string) => setComposer(v)}
              clearable={false}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  sendMsg();
                }
              }}
            />
          </div>
          <GlassButton
            aria-label={hasText ? "إرسال" : "رسالة صوتية"}
            style={circleBtn}
            onClick={hasText ? sendMsg : () => showNotice("الرسالة الصوتية للعرض فقط في المعاينة")}
          >
            <span style={{ position: "relative", width: 20, height: 20, display: "block" }}>
              <span aria-hidden style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 2, opacity: hasText ? 0 : 1, transform: hasText ? "scale(.6)" : "scale(1)", transition: "opacity .16s cubic-bezier(.05,.7,.1,1), transform .16s cubic-bezier(.05,.7,.1,1)" }}>
                <i style={{ width: 2, height: 8, borderRadius: 99, background: "currentColor", display: "block" }} />
                <i style={{ width: 2, height: 15, borderRadius: 99, background: "currentColor", display: "block" }} />
                <i style={{ width: 2, height: 11, borderRadius: 99, background: "currentColor", display: "block" }} />
                <i style={{ width: 2, height: 6, borderRadius: 99, background: "currentColor", display: "block" }} />
              </span>
              <span aria-hidden style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", opacity: hasText ? 1 : 0, transform: hasText ? "scale(1)" : "scale(.6)", transition: "opacity .16s cubic-bezier(.05,.7,.1,1), transform .16s cubic-bezier(.05,.7,.1,1)" }}>
                <ArrowUp size={18} />
              </span>
            </span>
          </GlassButton>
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
