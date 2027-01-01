// TRIAL-ONLY external preview (owner 1 Jan 2027): Ceyo surfaces rebuilt with
// the Liquid Glass kit copied verbatim into src/components/liquid-glass/.
// Customisation happens only here, through props and class names — the
// copied engine files are never edited. Without WebGL2 (or before first
// frame) every component keeps its plain CSS look from the kit itself, and
// with prefers-reduced-motion the springs stand still (kit behaviour).
import { useState } from "react";
import { Gift, Sparkles } from "lucide-react";
import { GlassActionButton, GlassBadge, GlassButton, GlassCard, GlassTabs } from "@/components/liquid-glass";
import { Checkbox } from "@/components/liquid-glass/controls/Checkbox";
import { RangeSlider } from "@/components/liquid-glass/controls/RangeSlider";
import { Switch } from "@/components/liquid-glass/controls/Switch";

const TABS = [
  { value: "home", label: "الرئيسية" },
  { value: "chat", label: "الشات" },
  { value: "settings", label: "الإعدادات" },
] as const;
type TabValue = (typeof TABS)[number]["value"];

const TAB_COPY: Record<TabValue, string> = {
  home: "قائمة البوتات والبحث في كروت زجاجية فوق خلفية ملونة حية.",
  chat: "هيدر الشات والفقاعات وأزرار الإرسال بنفس لغة الزجاج السائل.",
  settings: "صفوف الإعدادات والمفاتيح وخيارات التحديد بنفس السطح النضيف.",
};

export function LiquidGlassPreview() {
  const [tab, setTab] = useState<TabValue>("chat");
  const [notifyOn, setNotifyOn] = useState(true);
  const [syncOn, setSyncOn] = useState(false);
  const [speed, setSpeed] = useState(50);

  return (
    <div dir="rtl" lang="ar" style={{
      minHeight: "100dvh", color: "#fff", position: "relative", overflow: "hidden",
      background:
        "radial-gradient(620px 420px at 85% -5%, rgba(244,63,142,.55), transparent 60%)," +
        "radial-gradient(560px 460px at -10% 25%, rgba(10,132,255,.5), transparent 60%)," +
        "radial-gradient(520px 520px at 55% 110%, rgba(124,58,237,.5), transparent 62%), #070708",
      fontFamily: "inherit",
    }}>
      <main style={{ maxWidth: 430, margin: "0 auto", padding: "26px 18px 44px", display: "flex", flexDirection: "column", gap: 16 }}>
        <header style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <GlassBadge className="bg-pink-500 text-white" speed={0.25}>Liquid Glass · تجربة Ceyo</GlassBadge>
          <h1 style={{ fontSize: 26, lineHeight: 1.25, margin: 0, fontWeight: 750 }}>معاينة Ceyo بالزجاج السائل</h1>
          <p style={{ margin: 0, fontSize: 14.5, lineHeight: 1.6, color: "rgba(255,255,255,.74)" }}>
            نفس مكوّنات Liquid Glass الرسمية منسوخة حرفيًا، معروضة على أسطح Ceyo: الشات والإعدادات.
            من غير WebGL2 بتفضل النسخة العادية النضيفة، ومع تقليل الحركة الزجاج بيقف ثابت.
          </p>
        </header>

        <GlassTabs aria-label="أقسام المعاينة" options={TABS} value={tab} onValueChange={(v) => setTab(v as TabValue)} size="lg" />

        <div style={{ position: "relative" }}>
          <GlassCard className="p-5" live>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{
                width: 46, height: 46, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center",
                background: "linear-gradient(145deg,#f43f8e,#7c3aed)", fontWeight: 800, fontSize: 18,
                border: "1px solid rgba(255,255,255,.35)",
              }}>C</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 16.5, fontWeight: 700 }}>سيو · Ceyo</div>
                <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.66)" }}>{TAB_COPY[tab]}</div>
              </div>
              <span aria-label="هدية" style={{
                width: 44, height: 44, borderRadius: "50%", flex: "none", display: "grid", placeItems: "center",
                background: "rgba(28,28,31,.92)", border: "1px solid rgba(255,255,255,.18)",
              }}><Gift size={21} color="#f43f8e" strokeWidth={2.2} /></span>
            </div>
            <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ alignSelf: "flex-start", maxWidth: "82%", background: "rgba(255,255,255,.14)", border: "1px solid rgba(255,255,255,.16)", borderRadius: 20, padding: "10px 14px", fontSize: 14.5, lineHeight: 1.55 }}>
                أهلًا يا حمزة، أيوة معاك. جرّب الزرار تحت وشوف الزجاج بيتمدد إزاي.
              </div>
              <div style={{ alignSelf: "flex-end", maxWidth: "82%", background: "#ec4899", borderRadius: 20, padding: "10px 14px", fontSize: 14.5, lineHeight: 1.55 }}>
                حلو أوي، كمّل بقى على باقي الصفحات.
              </div>
            </div>
          </GlassCard>
          <div style={{ position: "absolute", top: -10, insetInlineStart: 14 }}>
            <GlassBadge className="bg-blue-500 text-white">جديد</GlassBadge>
          </div>
        </div>

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <GlassButton material="tinted" className="bg-pink-500 text-white" size="lg" icon={<Sparkles size={18} />}>
            اشترك دلوقتي
          </GlassButton>
          <GlassActionButton size="lg" successLabel="تم بنجاح" onAction={() => new Promise((r) => setTimeout(r, 900))}>
            جرّب الضغطة
          </GlassActionButton>
        </div>

        <GlassCard className="p-5">
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <Switch label="الإشعارات" description="تنبيهات الردود الجديدة" checked={notifyOn} onChange={setNotifyOn} color="#f43f8e" />
            <Checkbox label="مزامنة تلقائية" description="حدّث البوتات أول ما توصل" checked={syncOn} onChange={setSyncOn} color="#0a84ff" />
            <RangeSlider label="سرعة الرد" value={speed} onChange={setSpeed} color="#f43f8e" showValue />
          </div>
        </GlassCard>

        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.6, color: "rgba(255,255,255,.55)" }}>
          معاينة تجريبية منفصلة فقط — الإنتاج لم يُلمس. الملفات في src/components/liquid-glass/ منسوخة حرفيًا من الريجيستري الرسمي، والتخصيص هنا بالبروبز والكلاسات بس.
        </p>
      </main>
    </div>
  );
}
