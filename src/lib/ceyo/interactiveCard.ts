/** @doc Interactive in-chat cards (hotel/product/flight/restaurant/place/generic):
 * one card, many items; "Other" cycles the SAME card in place, actions go
 * back to the bot as structured events. State persists in message metadata
 * (tool result in transcript) + local index per cardId. */
export type InteractiveCardKind = "hotel" | "product" | "flight" | "restaurant" | "place" | "movie" | "music" | "job" | "weather" | "news" | "event" | "form" | "comparison" | "map" | "file" | "quiz" | "poll" | "generic";
export type CardAction = { id: string; label: string; primary?: boolean };
export type CardItem = {
  id: string; title: string; image?: string; rating?: number; reviews?: number;
  price?: string; subtitle?: string; details?: string[]; url?: string;
};
export type QuizQuestion = { question: string; choices: string[]; correct?: number; explain?: string };
export type InteractiveCardData = {
  cardId: string; kind: InteractiveCardKind; title?: string;
  items: CardItem[]; index: number; actions: CardAction[];
  questions?: QuizQuestion[]; // quiz/poll/form: same card steps through them
};
const KINDS = new Set(["hotel","product","flight","restaurant","place","movie","music","job","weather","news","event","form","comparison","map","file","quiz","poll","generic"]);
const https = (v: unknown) => {
  if (typeof v !== "string") return undefined;
  const t = v.trim().replace(/^http:\/\//i, "https://");
  return /^https:\/\/[^\s]+$/i.test(t) ? t.slice(0, 2000) : undefined;
};
const str = (v: unknown, n: number) => typeof v === "string" && v.trim() ? v.trim().slice(0, n) : undefined;
/** First usable string among aliases: an empty/invalid first field must not
 *  shadow a valid fallback ("" ?? name never fell through). */
const firstStr = (n: number, ...vs: unknown[]) => {
  for (const v of vs) { const s = str(v, n); if (s) return s; }
  return undefined;
};
const imageOf = (it: any) => {
  const candidates = [it?.image, it?.image_url, it?.imageUrl, it?.photo, it?.photo_url, it?.thumbnail, it?.thumb,
    ...(Array.isArray(it?.images) ? it.images.map((x: any) => typeof x === "string" ? x : x?.url) : []),
    ...(Array.isArray(it?.photos) ? it.photos.map((x: any) => typeof x === "string" ? x : x?.url) : [])];
  for (const c of candidates) { const u = https(c); if (u) return u; }
  return undefined;
};
/** Model numbers arrive as numbers, "4.5/5", "1,234" or "$49" alike. */
const num = (v: unknown): number => {
  if (typeof v === "number") return v;
  if (typeof v !== "string") return NaN;
  const m = v.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : NaN;
};

export function sanitizeInteractiveCard(raw: unknown): InteractiveCardData | null {
  const d = raw as Record<string, any>;
  if (!d || !Array.isArray(d.items)) return null;
  const seenItemIds = new Set<string>();
  const items: CardItem[] = d.items.slice(0, 12).flatMap((it: any, i: number) => {
    const title = firstStr(160, it?.title, it?.name);
    if (!title) return [];
    const rating = num(it?.rating);
    const reviews = num(it?.reviews);
    // Duplicate ids break React keys and the per-card index store; suffix them.
    let id = str(it?.id, 80) || `item-${i}`;
    if (seenItemIds.has(id)) id = `${id}-${i}`;
    seenItemIds.add(id);
    return [{
      id, title,
      image: imageOf(it),
      rating: Number.isFinite(rating) && rating > 0 ? Math.min(5, rating) : undefined,
      reviews: Number.isFinite(reviews) && reviews > 0 ? Math.round(reviews) : undefined,
      price: typeof it?.price === "number" && Number.isFinite(it.price) ? String(it.price) : str(it?.price, 60),
      subtitle: firstStr(200, it?.subtitle, it?.location, it?.address),
      details: Array.isArray(it?.details) ? [...new Set(it.details.map((x: unknown) => str(typeof x === "number" ? String(x) : x, 120)).filter(Boolean) as string[])].slice(0, 6) : undefined,
      url: https(it?.url),
    }];
  });
  const questions: QuizQuestion[] = (Array.isArray(d.questions) ? d.questions : []).slice(0, 30).flatMap((q: any) => {
    const question = firstStr(300, q?.question, q?.title);
    const choices = (Array.isArray(q?.choices) ? q.choices : Array.isArray(q?.options) ? q.options : [])
      .map((c: unknown) => str(typeof c === "object" ? (c as any)?.label : c, 160)).filter(Boolean).slice(0, 6) as string[];
    if (!question || choices.length < 2) return [];
    const correct = Number(q?.correct);
    return [{ question, choices, correct: Number.isInteger(correct) && correct >= 0 && correct < choices.length ? correct : undefined, explain: str(q?.explain, 300) }];
  });
  if (!items.length && !questions.length) return null;
  if (!items.length) items.push({ id: "quiz", title: str(d.title, 120) || "Quiz" });
  const seenActionIds = new Set<string>();
  const actions: CardAction[] = (Array.isArray(d.actions) ? d.actions : [])
    .slice(0, 4).flatMap((a: any) => {
      const id = str(a?.id, 40), label = str(a?.label, 40);
      if (!id || !label || id === "next" || id === "prev" || seenActionIds.has(id)) return [];
      seenActionIds.add(id);
      return [{ id, label, primary: a?.primary === true }];
    });
  return {
    cardId: str(d.cardId, 80) || `card-${items[0].id}`,
    kind: KINDS.has(String(d.kind || "").toLowerCase()) ? String(d.kind).toLowerCase() as InteractiveCardKind : "generic",
    title: str(d.title, 120), items,
    index: Math.min(items.length - 1, Math.max(0, Math.floor(Number(d.index) || 0))),
    actions: actions.length ? actions : [{ id: "book", label: "Book", primary: true }, { id: "details", label: "Details" }],
    questions: questions.length ? questions : undefined,
  };
}
export const nextIndex = (i: number, n: number, dir: 1 | -1) => n < 2 ? 0 : (i + dir + n) % n;
/** Structured event sent to the bot when a card action is tapped. */
export function cardActionMessage(data: InteractiveCardData, actionId: string, item: CardItem, ar: boolean): string {
  return ar
    ? `[كارت ${data.kind}] المستخدم ضغط "${actionId}" على: ${item.title}${item.price ? ` (${item.price})` : ""}${item.url ? ` ${item.url}` : ""}. كمّل من هنا (حجز/شراء يحتاج تأكيد وموافقة قبل أي دفع)، ولو هتحدّث الكارت استخدم show_card بنفس cardId=${data.cardId} عشان يتغيّر في مكانه من غير رد جديد.`
    : `[${data.kind} card] User tapped "${actionId}" on: ${item.title}${item.price ? ` (${item.price})` : ""}${item.url ? ` ${item.url}` : ""}. Continue from here (booking/buying needs confirmation + approval before any payment); to update the card call show_card with the same cardId=${data.cardId} so it changes in place, no new reply.`;
}
