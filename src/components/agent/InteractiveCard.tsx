/** @doc Rich interactive card in chat: image/title/rating/price + actions.
 * "Other" swaps the item inside the SAME card (animated, dots), no new reply. */
import { useEffect, useRef, useState } from "react";
import { Star, MapPin, ChevronLeft, ChevronRight, RefreshCw, BedDouble, ShoppingBag, Plane, UtensilsCrossed, Sparkles, Clapperboard, Music, Briefcase, CloudSun, Newspaper, CalendarDays, ListChecks, Scale, Map, FileText, GraduationCap, BarChart3, Check, X, RotateCcw, Trophy } from "lucide-react";
import { nextIndex, type InteractiveCardData } from "@/lib/ceyo/interactiveCard";
import { advancePhoto, stripTrackingParams, type PhotoWalk } from "@/lib/ceyo/cardPhoto";

const ICONS = { hotel: BedDouble, product: ShoppingBag, flight: Plane, restaurant: UtensilsCrossed, place: MapPin, movie: Clapperboard, music: Music, job: Briefcase, weather: CloudSun, news: Newspaper, event: CalendarDays, form: ListChecks, comparison: Scale, map: Map, file: FileText, quiz: GraduationCap, poll: BarChart3, generic: Sparkles } as const;
const OTHER: Record<string, [string, string]> = {
  hotel: ["Another hotel", "فندق غيره"], product: ["Another one", "غيره"], flight: ["Another flight", "رحلة غيرها"],
  restaurant: ["Another place", "مكان غيره"], place: ["Another place", "مكان غيره"], movie: ["Another movie", "فيلم غيره"],
  music: ["Another track", "أغنية غيرها"], job: ["Another job", "شغلانة غيرها"], weather: ["Another day", "يوم غيره"],
  news: ["Another story", "خبر غيره"], event: ["Another event", "ميعاد غيره"], form: ["Another option", "اختيار غيره"],
  comparison: ["Another one", "غيره"], quiz: ["Next question", "السؤال اللي بعده"], poll: ["Next", "اللي بعده"], map: ["Another place", "مكان غيره"], file: ["Another file", "ملف غيره"], generic: ["Another one", "غيره"],
};
const storeKey = (id: string) => `ceyo-card-index:${id}`;
/** Hotel/place photos often arrive missing or hotlink-blocked (403 on the
 *  model-supplied URL). cardPhoto walks candidates — item image, then
 *  Wikipedia (3) + Openverse (3) by title — preloading each with Image()
 *  before showing it, advancing on error, retrying once with a fresh
 *  fetch, and never caching a failure. */



/* Quiz / poll / form: tap an answer → SAME card shows correct/wrong, then
 * next question, score progress, final result + restart. No new reply. */
function QuizCard({ data, ar, onAction }: { data: InteractiveCardData; ar: boolean; onAction: Props["onAction"] }) {
  const qs = data.questions!;
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [answers, setAnswers] = useState<string[]>([]);
  const done = step >= qs.length;
  const q = qs[Math.min(step, qs.length - 1)];
  // Poll-ness is a property of the whole card, not the current question: one
  // question missing `correct` used to flip the whole quiz into a poll (or
  // back) mid-run, and the result screen read it off the last question.
  const scored = qs.filter((x) => x.correct !== undefined).length;
  const isPoll = data.kind === "poll" || scored === 0;
  const questionIsPoll = isPoll || q.correct === undefined;
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    if (!questionIsPoll && i === q.correct) setScore((v) => v + 1);
    setAnswers((a) => [...a, q.choices[i]]);
  };
  const next = () => { setPicked(null); setStep((v) => v + 1); };
  const reported = useRef(false);
  const restart = () => { reported.current = false; setStep(0); setPicked(null); setScore(0); setAnswers([]); };
  useEffect(() => {
    if (!done || reported.current) return;
    reported.current = true;
    onAction("quiz_done", { id: data.cardId, title: `${data.title || "Quiz"}: ${score}/${scored || qs.length} — ${answers.join(" | ")}` }, data);
  }, [done]); // eslint-disable-line
  return (
    <div className="icard ag-fade-in" data-kind={data.kind}>
      <div className="icard__body" key={done ? "done" : step}>
        <div className="icard__quizhead">
          <span>{data.title || (ar ? "اختبار" : "Quiz")}</span>
          <span>{done ? (ar ? "النتيجة" : "Result") : `${step + 1}/${qs.length}`}{!isPoll && !done ? ` · ${ar ? "نقاط" : "Score"} ${score}` : ""}</span>
        </div>
        <div className="icard__progress"><span style={{ width: `${(Math.min(step + (picked !== null ? 1 : 0), qs.length) / qs.length) * 100}%` }} /></div>
        {done ? (
          <div className="icard__result">
            <Trophy size={40} color="#ec4899" />
            <div className="icard__title">{isPoll ? (ar ? "شكرًا! اتسجلت إجاباتك" : "Thanks! Answers saved") : `${score}/${scored}`}</div>
            {!isPoll && <p>{score === scored ? (ar ? "كله صح، برافو!" : "Perfect score!") : score >= scored / 2 ? (ar ? "كويس جدًا" : "Well done") : (ar ? "حاول تاني وهتتحسن" : "Try again, you'll improve")}</p>}
            <button type="button" className="icard__btn icard__btn--primary" onClick={restart}><RotateCcw size={15} />{ar ? "ابدأ من الأول" : "Restart"}</button>
          </div>
        ) : (
          <>
            <div className="icard__title" dir="auto" style={{ marginTop: 12 }}>{q.question}</div>
            <div className="icard__choices">
              {q.choices.map((c, i) => {
                const state = picked === null ? "" : questionIsPoll ? (i === picked ? "picked" : "") : i === q.correct ? "right" : i === picked ? "wrong" : "";
                return (
                  <button key={i} type="button" className="icard__choice" data-state={state || undefined} disabled={picked !== null} onClick={() => pick(i)}>
                    <span dir="auto">{c}</span>
                    {state === "right" && <Check size={17} />}{state === "wrong" && <X size={17} />}
                  </button>
                );
              })}
            </div>
            {picked !== null && q.explain && <p className="icard__explain" dir="auto">{q.explain}</p>}
            {picked !== null && (
              <button type="button" className="icard__btn icard__btn--primary" style={{ width: "100%", marginTop: 12 }} onClick={next}>
                {step + 1 >= qs.length ? (ar ? "شوف النتيجة" : "See result") : (ar ? "السؤال اللي بعده" : "Next question")}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
type Props = { data: InteractiveCardData; ar: boolean; onAction: (actionId: string, item: InteractiveCardData["items"][number], data: InteractiveCardData) => void };

export function InteractiveCard({ data, ar, onAction }: {
  data: InteractiveCardData; ar: boolean;
  onAction: (actionId: string, item: InteractiveCardData["items"][number], data: InteractiveCardData) => void;
}) {
  const [index, setIndex] = useState(() => {
    try { const v = Number(localStorage.getItem(storeKey(data.cardId))); if (Number.isFinite(v) && data.items[v]) return v; } catch { /* private mode */ }
    return data.index;
  });
  const [dir, setDir] = useState<1 | -1>(1);
  const [photoSrc, setPhotoSrc] = useState<string | null>(null);
  const walkRef = useRef<PhotoWalk>({ queue: [], tried: [], fetchedFallback: false, retried: false });
  const photoGen = useRef(0);
  const photoBusy = useRef(false);
  const photoBusyGen = useRef(-1);
  useEffect(() => { try { localStorage.setItem(storeKey(data.cardId), String(index)); } catch { /* ignore */ } }, [index, data.cardId]);
  const currentItem = data.items[index] ?? data.items[0];
  // Walk the candidate list until one preloads; a rendered <img> error
  // re-enters here with the remaining queue (next source, then one retry).
  const advance = (gen: number, title: string) => {
    if (photoBusy.current) return;
    photoBusy.current = true;
    photoBusyGen.current = gen;
    void advancePhoto(title, walkRef.current)
      .then((r) => {
        if (photoGen.current !== gen) return;
        walkRef.current = { queue: r.queue, tried: r.tried, fetchedFallback: r.fetchedFallback, retried: r.retried };
        setPhotoSrc(r.url);
      })
      .catch(() => { if (photoGen.current === gen) setPhotoSrc(null); })
      // Clear busy when THIS advance owned it, even if the item changed
      // meanwhile: keying the clear on the current generation left busy
      // stuck true after a stale img-error retry, blocking all later photos.
      .finally(() => { if (photoBusyGen.current === gen) { photoBusy.current = false; photoBusyGen.current = -1; } });
  };
  useEffect(() => {
    // Reset per item (index swap, or the bot updated this item in place):
    // a failure on the previous item must not poison this one.
    const gen = ++photoGen.current;
    photoBusy.current = false;
    photoBusyGen.current = -1;
    setPhotoSrc(null);
    walkRef.current = {
      queue: currentItem?.image ? [stripTrackingParams(currentItem.image)] : [],
      tried: [], fetchedFallback: false, retried: false,
    };
    if (currentItem?.title) advance(gen, currentItem.title);
    return () => { if (photoGen.current === gen) photoGen.current++; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, currentItem?.id, currentItem?.image, currentItem?.title]);
  // Bot updated the same cardId in place → follow its index/items.
  useEffect(() => { setIndex((i) => (data.items[i] ? i : data.index)); }, [data.items, data.index]);
  if (data.questions?.length) return <QuizCard data={data} ar={ar} onAction={onAction} />;
  const item = data.items[index] ?? data.items[0];
  const Icon = ICONS[data.kind];
  const move = (d: 1 | -1) => { setDir(d); setIndex((i) => nextIndex(i, data.items.length, d)); };
  const stars = item.rating ? Math.round(item.rating) : 0;
  return (
    <div className="icard ag-fade-in" data-kind={data.kind}>
      <div className="icard__media" key={item.id} data-dir={dir}>
        {photoSrc
          ? <img key={photoSrc} src={photoSrc} alt={item.title} loading="lazy" referrerPolicy="no-referrer" onError={() => { setPhotoSrc(null); const gen = photoGen.current; setTimeout(() => advance(gen, item.title), 0); }} />
          : <span className="icard__placeholder"><Icon size={44} /></span>}
        {data.title && <span className="icard__badge">{data.title}</span>}
        {item.price && <span className="icard__price">{item.price}</span>}
        {data.items.length > 1 && <>
          <button type="button" className="icard__nav icard__nav--prev" aria-label={ar ? "اللي قبله" : "Previous"} onClick={() => move(-1)}><ChevronLeft size={18} /></button>
          <button type="button" className="icard__nav icard__nav--next" aria-label={ar ? "اللي بعده" : "Next"} onClick={() => move(1)}><ChevronRight size={18} /></button>
        </>}
      </div>
      <div className="icard__body" key={`b-${item.id}`} data-dir={dir}>
        <div className="icard__title" dir="auto">{item.title}</div>
        {item.rating ? (
          <div className="icard__rating" aria-label={`${item.rating}/5`}>
            {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={15} fill={n <= stars ? "#f5b301" : "none"} color={n <= stars ? "#f5b301" : "currentColor"} />)}
            <b>{item.rating.toFixed(1)}</b>
            {item.reviews ? <span>({item.reviews.toLocaleString(ar ? "ar-EG" : undefined)})</span> : null}
          </div>
        ) : null}
        {item.subtitle && <div className="icard__sub" dir="auto"><MapPin size={13} />{item.subtitle}</div>}
        {item.details?.length ? <div className="icard__details">{item.details.map((d) => <span key={d}>{d}</span>)}</div> : null}
        {data.items.length > 1 && (
          <div className="icard__dots" aria-hidden>{data.items.map((it, i) => <span key={it.id} data-on={i === index || undefined} />)}</div>
        )}
        <div className="icard__actions">
          {data.actions.map((a) => (
            <button key={a.id} type="button" className={a.primary ? "icard__btn icard__btn--primary" : "icard__btn"}
              onClick={() => onAction(a.id, item, data)}>{a.label}</button>
          ))}
          {data.items.length > 1 && (
            <button type="button" className="icard__btn" onClick={() => move(1)}>
              <RefreshCw size={15} />{ar ? OTHER[data.kind][1] : OTHER[data.kind][0]}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
