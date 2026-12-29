/**
 * Phase 6 — bot profile page.
 *
 * Clean sheet: close (top-left) / share identity card (top-right), big
 * avatar with edit pencil, name, derived live status, capsule icon tabs
 * (Activity, Approvals, Browser, Scheduled, Identity). Every list is real
 * data for THIS bot only (botProfileLoader + server approvals projection);
 * empty tabs say so honestly. Share carries name + public description
 * only — never instructions or memory. Arabic/English with RTL/LTR.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Bell, ChevronLeft, ChevronRight, Clock3, Copy, Library,
  Monitor, MoreHorizontal, Pause, Pencil, Play, Share2, Sparkles, Star,
} from "lucide-react";
import { toast } from "sonner";
import type { AgentInfo } from "@/lib/agentsky/client";
import { useUserLang } from "@/lib/authI18n";
import { ResourceList } from "@/components/agent/ResourceList";
import { BotAvatar } from "./HubParts";
import { MemoryBank, SkillsList } from "./BotBrain";
import {
  deriveLiveStatus, formatDate, formatWhen, groupActivityByDay,
  isActiveStatus, recurrenceLabel, shareCardText, statusLabel,
  type BotProfileData, type ProfileTab, type ScheduledItem,
} from "./botProfileData";
import { loadBotProfileData, setAutoExtract, toggleRoutine } from "./botProfileLoader";
import type { MorningSettings } from "@/lib/ceyo/morningRecord";
import "@/styles/bot-profile.css";


export interface BotProfilePageProps {
  agent: AgentInfo;
  onBack: () => void;
  onEdit: () => void;
  onOpenChat?: () => void;
  onComputer?: () => void;
  onMakePrimary?: () => void;
  onDelete?: () => void;
  /** Injected data (preview/tests). Undefined = load this bot's real data. */
  data?: BotProfileData | null;
  initialTab?: ProfileTab;
  initialSub?: "soul" | "memory" | "library" | "routines" | "skills" | "activity" | "approvals" | "browser" | "identity";
  initialShareOpen?: boolean;
  langOverride?: "ar" | "en";
  /** Preview-only brain data; omitted in the product (real loads). */
  brainPreview?: {
    memories: { id: string; content: string; bot_id: string | null; kind: string }[];
  };
  onStopWork?: () => void;
  onToggleRoutine?: (item: ScheduledItem) => Promise<boolean>;
  onSaveMorning?: (settings: MorningSettings) => Promise<boolean>;
  onTestMorning?: () => Promise<string>;
  onSetAutoExtract?: (enabled: boolean) => Promise<boolean>;
  onSaveSoul?: (prompt: string) => Promise<boolean>;
}

export function BotProfilePage(props: BotProfilePageProps) {
  const { agent, onBack, onEdit } = props;
  const userLang = useUserLang();
  const ar = props.langOverride ? props.langOverride === "ar" : userLang.startsWith("ar");
  const L = (en: string, a: string) => (ar ? a : en);
    const [sub, setSub] = useState<NonNullable<BotProfilePageProps["initialSub"]> | null>(props.initialSub ?? (props.initialTab === "scheduled" ? "routines" : props.initialTab === "identity" ? "identity" : props.initialTab ?? null));
  const [moreOpen, setMoreOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(props.initialShareOpen ?? false);
  const [loaded, setLoaded] = useState<BotProfileData | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [soulDraft, setSoulDraft] = useState(agent.prompt);
  const [soulBusy, setSoulBusy] = useState(false);
  const [notify, setNotify] = useState(() => {
    try { return localStorage.getItem(`ceyo_bot_notify:${agent.id}`) !== "0"; } catch { return true; }
  });
  const data = props.data !== undefined ? props.data : loaded;
  const loading = data === null;

  useEffect(() => {
    if (props.data !== undefined) return;
    let active = true;
    setLoaded(null);
    void loadBotProfileData(agent.id, agent.isDefault)
      .then((d) => { if (active) setLoaded(d); })
      .catch(() => { if (active) setLoaded({ activity: [], approvals: [], browser: [], scheduled: [], soulUpdatedAt: null, memoryUpdatedAt: null, memoryCount: 0, autoExtract: null, morning: { settings: null, lastDelivery: null, availability: { calendar: false, email: false } }, sourcesFailed: ["all"] }); });
    // Activity must not freeze at first load (Dec 28 "No activity yet"
    // while work ran): poll while the profile is visible; realtime/RLS
    // failures then degrade to 15s freshness instead of stale empty.
    const timer = window.setInterval(() => {
      if (document.hidden || !active) return;
      void loadBotProfileData(agent.id, agent.isDefault).then((d) => { if (active) setLoaded(d); }).catch(() => {});
    }, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [agent.id, agent.isDefault, props.data, reloadKey]);

  const live = useMemo(
    () => deriveLiveStatus(data ?? { activity: [], approvals: [] }),
    [data],
  );
  const liveLabel = live.status === "working" ? L("Working", "شغال")
    : live.status === "thinking" ? L("Thinking", "بيفكر") : "";
  const liveDetail = {
    workingOn: L("Working on a task right now", "شغال على مهمة دلوقتي"),
    waitingYou: L("Waiting for your reply", "مستني ردك"),
    queued: L("Working on a task", "شغال على مهمة"),
    waitingApproval: L("Waiting for your approval", "مستني موافقتك"),
    available: "",
  }[live.detailKey] ?? "";

  const shareText = shareCardText(agent, ar);
  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      toast.success(L("Copied", "اتنسخ"));
    } catch { toast.error(L("Could not copy", "معرفناش ننسخ")); }
  };
  const shareCard = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: agent.name, text: shareText }); return; }
      catch { /* user cancelled or unsupported: fall through to copy */ }
    }
    await copyShare();
  };


  const chipTone = (status: string) =>
    isActiveStatus(status) ? "active"
      : ["failed", "rejected", "cancelled"].includes(status) ? "bad"
      : ["completed", "done", "approved"].includes(status) ? "ok" : undefined;

  const empty = (title: string, body: string) => (
    <div className="bp-empty"><strong>{title}</strong><p>{body}</p></div>
  );
  const failedNote = data && data.sourcesFailed.length > 0 && (
    <p className="bp-note" role="status">
      {L("Some of this couldn't load just now.", "في حاجات مقدرناش نجيبها دلوقتي.")}
      <button type="button" onClick={() => setReloadKey((k) => k + 1)}>{L("Retry", "حاول تاني")}</button>
    </p>
  );
  const skeletons = <><div className="bp-skeleton" /><div className="bp-skeleton" /></>;

  /* ------------------------------ panels ------------------------------ */

  const activityPanel = loading ? skeletons : !data.activity.length
    ? empty(L("No activity yet", "لسه مفيش نشاط"),
        L("Tasks and scheduled work this bot runs will show up here. Chat replies stay in the chat.", "المهام والشغل المجدول اللي البوت ده بيشتغل عليه هيظهروا هنا. ردود الشات بتفضل في الشات."))
    : groupActivityByDay(data.activity).map((group) => (
      <section key={group.key}>
        <h3 className="bp-day">
          {group.key === "today" ? L("Today", "النهارده") : group.key === "yesterday" ? L("Yesterday", "امبارح") : L("Earlier", "قبل كده")}
        </h3>
        <div className="bp-list">
          {group.items.map((item) => (
            <div className="bp-row" key={item.id}>
              <span className="bp-row-main">
                <span className="bp-row-title" dir="auto">{item.title}</span>
                {item.detail && <span className="bp-row-detail" dir="auto">{item.detail}</span>}
              </span>
              <span className="bp-row-meta">
                <span className="bp-row-time">{formatWhen(item.at, ar)}</span>
                <span className="bp-status-text" data-tone={chipTone(item.status)}>{statusLabel(item.status, ar)}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    ));

  const approvalsPanel = loading ? skeletons : !data.approvals.length
    ? empty(L("No approvals yet", "لسه مفيش موافقات"),
        L("When this bot asks before acting, the request and your decision will show here.",
          "لما البوت ده يطلب إذنك قبل ما يعمل حاجة، الطلب وقرارك هيظهروا هنا."))
    : (
      <div className="bp-list">
        {data.approvals.map((item) => (
          <div className="bp-row" key={item.id}>
            <span className="bp-row-main">
              <span className="bp-row-title" dir="auto">{item.title}</span>
              {item.detail && <span className="bp-row-detail" dir="ltr">{item.detail}</span>}
            </span>
            <span className="bp-row-meta">
              <span className="bp-row-time">{formatWhen(item.at, ar)}</span>
              <span className="bp-status-text" data-tone={chipTone(item.status)}>{statusLabel(item.status, ar)}</span>
            </span>
          </div>
        ))}
      </div>
    );

  const browserPanel = (
    <>
      {loading ? skeletons : !data.browser.length
        ? empty(L("No browser tasks yet", "لسه مفيش مهام متصفح"),
            L("Sites this bot opens for you will show up here.", "المواقع اللي البوت ده بيفتحها عشانك هتظهر هنا."))
        : (
          <div className="bp-list">
            {data.browser.map((item) => (
              <div className="bp-row" key={item.id}>
                <span className="bp-row-main">
                  <span className="bp-row-title" dir="auto">
                    {item.title || L("Browser is open now", "متصفح البوت مفتوح دلوقتي")}
                  </span>
                  {item.host && item.host !== item.title && <span className="bp-row-detail" dir="ltr">{item.host}</span>}
                </span>
                <span className="bp-row-meta">
                  <span className="bp-row-time">{formatWhen(item.at, ar)}</span>
                  <span className="bp-status-text" data-tone={chipTone(item.status)}>{statusLabel(item.status, ar)}</span>
                </span>
              </div>
            ))}
          </div>
        )}
    </>
  );

  const scheduledPanel = <ScheduledPanel
    ar={ar} loading={loading} items={data?.scheduled ?? []}
    onToggle={props.onToggleRoutine ?? (async (item) => {
      const ok = await toggleRoutine(item.id, item.active);
      if (ok) setReloadKey((k) => k + 1);
      return ok;
    })}
    empty={empty}
  />;

  const identityPanel = (
    <>
      <button type="button" className="bp-edit-wide" onClick={onEdit}>{L("Edit", "تعديل")}</button>
      <div className="bp-id-cards bp-ig-idrows">
        <button type="button" className="bp-id-card" data-kind="soul" onClick={() => setSub("soul")}
          aria-label={L("Soul — personality and instructions", "الروح — الشخصية والتعليمات")}>
          <span className="bp-id-kicker">ACCESS WITH CARE</span>
          <strong>SOUL</strong>
          <small>{L("Personality & instructions", "الشخصية والتعليمات")}</small>
          <span className="bp-id-date">
            {data?.soulUpdatedAt
              ? `${L("Updated", "آخر تحديث")} ${formatDate(data.soulUpdatedAt, ar)}`
              : L("Not edited yet", "لسه متعدلش")}
          </span>
        </button>
        <button type="button" className="bp-id-card" data-kind="memory" onClick={() => setSub("memory")}
          aria-label={L("Memory — what this bot remembers", "الذاكرة — اللي البوت ده فاكره")}>
          <span className="bp-id-kicker">ACCESS WITH CARE</span>
          <strong>MEMORY</strong>
          <small>{data ? L(`${data.memoryCount} memories`, `${data.memoryCount} ذكرى`) : L("What it remembers", "اللي فاكره")}</small>
          <span className="bp-id-date">
            {data?.memoryUpdatedAt
              ? `${L("Updated", "آخر تحديث")} ${formatDate(data.memoryUpdatedAt, ar)}`
              : L("Nothing saved yet", "لسه مفيش حاجة محفوظة")}
          </span>
        </button>
      </div>


      <h3 className="bp-section">{L("More", "حاجات تانية")}</h3>
      <div className="bp-list">
        <button type="button" className="bp-row" onClick={() => setSub("library")}>
          <span className="bp-row-main"><span className="bp-row-title">{L("Library", "المكتبة")}</span></span>
          <ChevronRight size={18} className="bp-row-chev" />
        </button>
        {props.onComputer && (
          <button type="button" className="bp-row" onClick={props.onComputer}>
            <span className="bp-row-main"><span className="bp-row-title">{L("Computer", "الكمبيوتر")}</span></span>
            <ChevronRight size={18} className="bp-row-chev" />
          </button>
        )}
        <button type="button" className="bp-row" aria-pressed={notify}
          onClick={() => setNotify((n) => {
            const next = !n;
            try { localStorage.setItem(`ceyo_bot_notify:${agent.id}`, next ? "1" : "0"); } catch { /* storage unavailable */ }
            return next;
          })}>
          <span className="bp-row-main"><span className="bp-row-title">{L("Notifications", "الإشعارات")}</span></span>
          <span className="bp-status-text">{notify ? L("On", "شغالة") : L("Off", "مقفولة")}</span>
        </button>
        {props.onMakePrimary && (
          <button type="button" className="bp-row" onClick={props.onMakePrimary}>
            <span className="bp-row-main"><span className="bp-row-title">{L("Make primary bot", "اجعله البوت الأساسي")}</span></span>
          </button>
        )}
        {props.onDelete && (
          <button type="button" className="bp-row" onClick={props.onDelete}>
            <span className="bp-row-main"><span className="bp-row-title bp-danger">{L("Delete bot", "حذف البوت")}</span></span>
          </button>
        )}
      </div>
    </>
  );

  /* ------------------------------ sub-views ------------------------------ */

  const subHead = (title: string) => (
    <div className="bp-sub-head">
      <button type="button" className="bp-round" aria-label={L("Back", "رجوع")} onClick={() => setSub(sub === "soul" || sub === "memory" ? "identity" : null)}>
        {ar ? <ChevronRight size={21} /> : <ChevronLeft size={21} />}
      </button>
      <h2>{title}</h2>
    </div>
  );

  const soulView = (
    <>
      {subHead("SOUL")}
      <p className="bp-explain">
        {L("This is how your bot behaves: its personality and the instructions it follows. Only you can see or change it.",
           "دي طريقة تصرف البوت بتاعك: شخصيته والتعليمات اللي بيمشي عليها. إنت بس اللي تقدر تشوفها وتغيّرها.")}
      </p>
      <label className="bp-explain" htmlFor="bp-soul-editor">{L("Personality & instructions (SOUL)", "الشخصية والتعليمات (SOUL)")}</label>
      <textarea id="bp-soul-editor" className="cx-field cx-area" dir="auto" rows={8} maxLength={8000}
        value={soulDraft} onChange={(e) => setSoulDraft(e.target.value)}
        placeholder={L("How should this bot behave and talk?", "ازاي البوت يتصرف ويتكلم؟")}
        aria-label={L("Personality and instructions", "الشخصية والتعليمات")} />
      <div className="bp-actions" style={{ marginTop: 16 }}>
        <button type="button" className="bp-btn" data-variant="pink" disabled={soulBusy || soulDraft === agent.prompt}
          onClick={async () => { if (!props.onSaveSoul) { onEdit(); return; } setSoulBusy(true);
            const ok = await props.onSaveSoul(soulDraft.trim()).catch(() => false); setSoulBusy(false);
            if (ok) toast.success(L("Personality saved", "اتحفظت الشخصية"));
            else toast.error(L("Could not save personality", "معرفناش نحفظ الشخصية")); }}>
          <Pencil size={16} />{soulBusy ? "…" : L("Save personality", "حفظ الشخصية")}
        </button>
      </div>
    </>
  );

  const memoryView = (
    <>
      {subHead("MEMORY")}
      <p className="bp-explain">
        {L("What this bot remembers about you. Memories marked “All bots” are shared with your other bots; the rest belong to this bot only. You can edit or delete any of them.",
           "اللي البوت ده فاكره عنك. الذكريات اللي مكتوب عليها «كل البوتات» مشتركة مع بوتاتك التانية، والباقي خاص بالبوت ده بس. تقدر تعدّل أو تحذف أي واحدة.")}
      </p>
      <AutoExtractToggle
        ar={ar}
        value={data?.autoExtract ?? null}
        onChange={props.onSetAutoExtract ?? (async (enabled) => {
          const ok = await setAutoExtract(agent.id, enabled);
          if (ok) setLoaded((d) => (d ? { ...d, autoExtract: enabled } : d));
          return ok;
        })}
      />
      <MemoryBank botId={agent.id} initialItems={props.brainPreview?.memories} />
    </>
  );

  const libraryView = (
    <>
      {subHead(L("Library", "المكتبة"))}
      <ResourceList kind="files" botId={agent.id} primary={agent.isDefault} />
    </>
  );

  /* ------------------------------ render ------------------------------ */

  const rowBtn = (icon: React.ReactNode, label: string, value: string, fn: () => void) => (
    <button type="button" className="bp-v5-row" onClick={fn}>
      {icon && <span className="bp-v5-ric">{icon}</span>}<span className="bp-v5-lab">{label}</span>
      {value && <span className="bp-v5-val">{value}</span>}
      <ChevronRight size={19} className="bp-v5-chev" aria-hidden />
    </button>
  );
  const activeRoutines = (data?.scheduled ?? []).filter((r) => r.active).length;
  const subViews: Record<string, React.ReactNode> = {
    soul: soulView, memory: memoryView, library: libraryView,
    routines: <>{subHead(L("Routines", "الروتينات"))}{scheduledPanel}</>,
    skills: <>{subHead(L("Skills", "المهارات"))}<SkillsList botId={agent.id} /></>,
    activity: <>{subHead(L("Activity", "النشاط"))}{failedNote}{activityPanel}</>,
    approvals: <>{subHead(L("Approvals", "الموافقات"))}{approvalsPanel}</>,
    browser: <>{subHead(L("Browser tasks", "مهام المتصفح"))}{browserPanel}</>,
    identity: <>{subHead(L("Identity", "الهوية"))}{identityPanel}</>,
  };

  return (
    <section className="bp-page bp-v5" dir={ar ? "rtl" : "ltr"} lang={ar ? "ar" : "en"}
      aria-label={L(`${agent.name} profile`, `ملف ${agent.name}`)}>
      <header className="bp-head" dir="ltr">
        {sub ? <span className="bp-round" aria-hidden style={{ visibility: "hidden" }} /> : (
          <button type="button" className="bp-round" aria-label={L("Back", "رجوع")} onClick={onBack}>
            <ChevronLeft size={21} />
          </button>
        )}
        {!sub && <span className="bp-head-title" dir="auto">{agent.name}</span>}
        <span className="bp-head-group">
          <button type="button" className="bp-round" aria-label={L("Share identity card", "مشاركة بطاقة التعريف")}
            onClick={() => setShareOpen(true)}>
            <Share2 size={19} />
          </button>
          <button type="button" className="bp-round" aria-label={L("More", "المزيد")} onClick={() => setMoreOpen(true)}>
            <MoreHorizontal size={20} />
          </button>
        </span>
      </header>

      {sub ? (
        <div className="bp-panel bp-v5-panel">{subViews[sub]}</div>
      ) : (
        <div className="bp-v5-main bp-grokig">
          {/* Grok Bot hero (centered avatar/name) merged with Instagram
              profile (gradient ring, stats, bio, Edit/Share, highlights). */}
          <div className="bp-gi-hero">
            <div className="bp-ig-ring">
              <BotAvatar agent={agent} size={92} state={live.status === "working" ? "tool" : live.status === "thinking" ? "thinking" : "hello"} />
            </div>
            <h1 className="bp-name" dir="auto">{agent.name}</h1>
            {!liveLabel && <p className="bp-desc" dir="auto">{agent.description || (agent.isDefault ? L("Your primary bot", "البوت الأساسي بتاعك") : "")}</p>}
            {liveLabel && <span className="bp-status" data-live={live.status} role="status">{liveLabel}</span>}
            {liveDetail && <p className="bp-status-detail">{liveDetail}</p>}
            {liveLabel && <div className="bp-progress" role="progressbar" aria-label={liveLabel}><i /></div>}
            {liveLabel && props.onStopWork && (
              <button type="button" className="bp-stop" onClick={props.onStopWork}>{L("Stop", "إيقاف")}</button>
            )}
          </div>

          <div className="bp-ig-stats bp-gi-stats">
            <button type="button" onClick={() => setSub("activity")}><b>{data?.activity.length ?? 0}</b><span>{L("Activity", "نشاط")}</span></button>
            <button type="button" onClick={() => setSub("routines")}><b>{activeRoutines}</b><span>{L("Routines", "روتينات")}</span></button>
            <button type="button" onClick={() => setSub("memory")}><b>{data?.memoryCount ?? 0}</b><span>{L("Memories", "ذكريات")}</span></button>
          </div>

          <div className="bp-ig-actions">
            <button type="button" className="bp-ig-btn" onClick={onEdit}>{L("Edit bot", "تعديل البوت")}</button>
            <button type="button" className="bp-ig-btn" onClick={() => setShareOpen(true)}>{L("Share profile", "مشاركة الملف")}</button>
            {props.onOpenChat && <button type="button" className="bp-ig-btn bp-ig-btn-icon" aria-label={L("Message", "رسالة")} onClick={props.onOpenChat}><Share2 size={18} /></button>}
          </div>

          <div className="bp-ig-highlights">
            <button type="button" onClick={() => setSub("library")}><span className="bp-ig-hl"><Library size={26} /></span><small>{L("Library", "المكتبة")}</small></button>
            {props.onComputer && <button type="button" onClick={props.onComputer}><span className="bp-ig-hl"><Monitor size={26} /></span><small>{L("Computer", "الكمبيوتر")}</small></button>}
            <button type="button" onClick={() => setSub("skills")}><span className="bp-ig-hl"><Sparkles size={26} /></span><small>{L("Skills", "المهارات")}</small></button>
            <button type="button" onClick={() => setSub("identity")}><span className="bp-ig-hl"><Star size={26} /></span><small>{L("Identity", "الهوية")}</small></button>
            <button type="button" onClick={() => setSub("approvals")}><span className="bp-ig-hl"><Bell size={26} /></span><small>{L("Approvals", "الموافقات")}</small></button>
          </div>

          <h2 className="bp-v5-section">{L("Bot setup", "إعداد البوت")}</h2>
          <div className="bp-v5-card bp-ig-rows">
            {rowBtn(<Clock3 size={21} />, L("Routines", "الروتينات"), activeRoutines ? L(`${activeRoutines} active`, `${activeRoutines} مفعّل`) : L("No active routine", "لا يوجد روتين مفعّل"), () => setSub("routines"))}
            {rowBtn(<Sparkles size={21} />, L("Skills", "المهارات"), "", () => setSub("skills"))}
            {rowBtn(<Star size={21} />, L("Identity", "الهوية"), "", () => setSub("identity"))}
          </div>

          <h2 className="bp-v5-section">{L("Voice", "الصوت")}</h2>
          <div className="bp-v5-card bp-ig-rows">
            {rowBtn(null, L("Voice", "الصوت"), agent.voiceSettings?.voiceName || (agent.voiceSettings?.voice && agent.voiceSettings.voice !== "Not set" ? agent.voiceSettings.voice : L("Auto", "تلقائي")), onEdit)}
            {rowBtn(null, L("Speed", "السرعة"), `${agent.voiceSettings?.speed ?? 1}x`, onEdit)}
            {rowBtn(null, L("Language", "اللغة"), agent.voiceSettings?.language || "Auto", onEdit)}
          </div>

          <h2 className="bp-v5-section">{L("Alerts", "التنبيهات")}</h2>
          <div className="bp-v5-card bp-ig-rows">
            <button type="button" className="bp-v5-row" role="switch" aria-checked={notify}
              aria-label={L("Notifications", "الإشعارات")}
              onClick={() => setNotify((n) => {
                const next = !n;
                try { localStorage.setItem(`ceyo_bot_notify:${agent.id}`, next ? "1" : "0"); } catch { /* storage unavailable */ }
                return next;
              })}>
              <span className="bp-v5-ric"><Bell size={21} /></span>
              <span className="bp-v5-lab">{L("Notifications", "الإشعارات")}</span>
              <span className="bp-v5-switch" data-on={notify}><i aria-hidden /></span>
            </button>
          </div>
          <p className="bp-v5-note">{L("Get notified when this bot finishes or needs you.", "تلقي إشعار عندما ينتهي هذا البوت أو يحتاجك.")}</p>
        </div>
      )}

      {moreOpen && (
        <div className="bp-scrim" onPointerDown={() => setMoreOpen(false)}>
          <div className="bp-sheet bp-v5-sheet" role="dialog" aria-modal="true" aria-label={L("More", "المزيد")}
            onPointerDown={(e) => e.stopPropagation()}>
            {([["activity", L("Activity", "النشاط")], ["approvals", L("Approvals", "الموافقات")],
               ["browser", L("Browser tasks", "مهام المتصفح")], ["identity", L("Identity", "الهوية")],
               ["soul", "SOUL"], ["memory", "MEMORY"]] as const).map(([key, label]) => (
              <button key={key} type="button" onClick={() => { setMoreOpen(false); setSub(key); }}>
                <span>{label}</span><ChevronRight size={18} aria-hidden />
              </button>
            ))}
            {props.onMakePrimary && (
              <button type="button" onClick={() => { setMoreOpen(false); props.onMakePrimary?.(); }}>
                <span>{L("Make primary bot", "اجعله البوت الأساسي")}</span><Star size={18} aria-hidden />
              </button>
            )}
            {props.onDelete && (
              <button type="button" className="bp-danger" onClick={() => { setMoreOpen(false); props.onDelete?.(); }}>
                <span>{L("Delete bot", "حذف البوت")}</span>
              </button>
            )}
            <button type="button" onClick={() => setMoreOpen(false)}><span>{L("Close", "إغلاق")}</span></button>
          </div>
        </div>
      )}

      {shareOpen && (
        <div className="bp-scrim" onPointerDown={() => setShareOpen(false)}>
          <div className="bp-sheet" role="dialog" aria-modal="true"
            aria-label={L("Share identity card", "مشاركة بطاقة التعريف")}
            onPointerDown={(e) => e.stopPropagation()}>
            <div className="bp-share-card">
              <BotAvatar agent={agent} size={84} state="hello" />
              <strong dir="auto">{agent.name}</strong>
              <p dir="auto">{shareText.split("\n")[1]}</p>
              <small>CEYO · ceyo.si</small>
            </div>
            <p className="bp-note" style={{ textAlign: "center" }}>
              {L("Only the name and public description are shared — never instructions or memory.",
                 "الاسم والوصف العام بس اللي بيتمشاركوا — التعليمات والذاكرة لأ.")}
            </p>
            <div className="bp-sheet-actions">
              <button type="button" className="bp-btn" data-variant="pink" onClick={() => void shareCard()}>
                <Share2 size={17} />{L("Share", "مشاركة")}
              </button>
              <button type="button" className="bp-btn" onClick={() => void copyShare()}>
                <Copy size={17} />{L("Copy", "نسخ")}
              </button>
              <button type="button" className="bp-btn" onClick={() => setShareOpen(false)}>
                {L("Close", "إغلاق")}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function AutoExtractToggle({ ar, value, onChange }: {
  ar: boolean;
  value: boolean | null;
  onChange: (enabled: boolean) => Promise<boolean>;
}) {
  const L = (en: string, a: string) => (ar ? a : en);
  const [busy, setBusy] = useState(false);
  const [local, setLocal] = useState<boolean | null>(null);
  const on = local ?? value;
  useEffect(() => { setLocal(null); }, [value]);
  if (on === null) return null;
  return (
    <div className="bp-toggle-row">
      <span className="bp-row-main">
        <strong>{L("Automatic memory", "الحفظ التلقائي")}</strong>
        <small>{L("Save important facts from your chats automatically.",
                  "يحفظ المعلومات المهمة من كلامك تلقائيًا.")}</small>
      </span>
      <button type="button" role="switch" aria-checked={on} data-on={on} className="bp-switch"
        aria-label={L("Automatic memory", "الحفظ التلقائي")} disabled={busy}
        onClick={() => {
          const next = !on;
          setBusy(true); setLocal(next);
          void onChange(next).then((ok) => {
            if (!ok) { setLocal(on); toast.error(L("Could not save", "معرفناش نحفظ")); }
          }).finally(() => setBusy(false));
        }}>
        <i aria-hidden />
      </button>
    </div>
  );
}

function ScheduledPanel({ ar, loading, items, onToggle, empty }: {
  ar: boolean;
  loading: boolean;
  items: ScheduledItem[];
  onToggle: (item: ScheduledItem) => Promise<boolean>;
  empty: (title: string, body: string) => React.ReactNode;
}) {
  const L = (en: string, a: string) => (ar ? a : en);
  const [openId, setOpenId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pausedLocal, setPausedLocal] = useState<Record<string, boolean>>({});
  const toggle = useCallback(async (item: ScheduledItem) => {
    setBusyId(item.id);
    const ok = await onToggle(item).catch(() => false);
    if (ok) setPausedLocal((m) => ({ ...m, [item.id]: item.active }));
    else toast.error(L("Could not update this routine", "معرفناش نحدّث الروتين ده"));
    setBusyId(null);
  }, [onToggle, ar]);

  return (
    <>
      {loading ? <><div className="bp-skeleton" /><div className="bp-skeleton" /></>
        : !items.length
          ? empty(L("Nothing scheduled", "مفيش حاجة مجدولة"),
              L("Routines this bot runs on a schedule will show up here.",
                "الروتينات اللي البوت ده بيشغّلها في معاد ثابت هتظهر هنا."))
          : (
            <div className="bp-list">
              {items.map((item) => {
                const paused = pausedLocal[item.id] ?? !item.active;
                const state = paused ? "paused" : item.state;
                const open = openId === item.id;
                return (
                  <div key={item.id}>
                    <button type="button" className="bp-row" aria-expanded={open}
                      onClick={() => setOpenId(open ? null : item.id)}>
                      <span className="bp-row-main">
                        <span className="bp-row-title" dir="auto">{item.title}</span>
                        <span className="bp-row-detail">
                          {[recurrenceLabel(item.recurrence, ar),
                            !paused && item.nextRunAt
                              ? `${L("Next", "الجاي")} ${formatWhen(item.nextRunAt, ar)}` : ""]
                            .filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="bp-row-meta">
                        <span className="bp-status-text" data-tone={state === "running" ? "active" : state === "overdue" ? "bad" : undefined}>
                          {statusLabel(state, ar)}
                        </span>
                      </span>
                      <ChevronRight size={18} className="bp-row-chev" aria-hidden />
                    </button>
                    {open && (
                      <div className="bp-expand">
                        {item.goal && <p dir="auto">{item.goal}</p>}
                        {item.lastError && <p className="bp-err" dir="auto">{item.lastError}</p>}
                        {item.lastResult && <p dir="auto">{item.lastResult}</p>}
                        <div className="bp-actions">
                          <button type="button" className="bp-btn" disabled={busyId === item.id}
                            onClick={() => void toggle({ ...item, active: !paused })}>
                            {paused ? <Play size={16} /> : <Pause size={16} />}
                            {paused ? L("Resume", "شغّل") : L("Pause", "وقّف")}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
    </>
  );
}
