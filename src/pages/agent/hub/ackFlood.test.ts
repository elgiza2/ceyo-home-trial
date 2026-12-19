import { describe, expect, it } from "vitest";
import { collapseAckFlood, isAckText } from "./ackFlood";

const ACK = "تمام، وصلتني وهعملها لك، وهقولك أول ما تخلص. لو عايز تلغيها قولي «الغيها».";
const ack = (id: number) => ({ id, role: "agent" as const, text: ACK });
const user = (id: number, text = "اعمل كذا") => ({ id, role: "user" as const, text });
const agent = (id: number, text: string) => ({ id, role: "agent" as const, text });

describe("ack flood collapse", () => {
  it("recognises the queued ack in both languages only", () => {
    expect(isAckText(ACK)).toBe(true);
    expect(isAckText("Got it — I’ll get it done and tell you as soon as it’s ready. Say “cancel it” if you want to drop it.")).toBe(true);
    expect(isAckText("تمام، وصلتني")).toBe(false);
    expect(isAckText("خلصت، النتيجة جاهزة فوق.")).toBe(false);
  });

  it("folds a flood of identical acks into one and keeps the original chat", () => {
    const bubbles = [user(1), agent(2, "رد حقيقي"), ...Array.from({ length: 20 }, (_, i) => ack(10 + i))];
    const { visible, folded } = collapseAckFlood(bubbles);
    expect(visible.map((b) => b.id)).toEqual([1, 2, 10]);
    expect(folded.get(bubbles[2])).toBe(19);
  });

  it("user messages between acks do not reopen the flood", () => {
    const { visible } = collapseAckFlood([ack(1), user(2), ack(3), user(4), ack(5)]);
    expect(visible.map((b) => b.id)).toEqual([1, 2, 4]);
  });

  it("a substantive agent reply lets a later ack show again", () => {
    const { visible } = collapseAckFlood([ack(1), ack(2), agent(3, "خلصت"), user(4), ack(5)]);
    expect(visible.map((b) => b.id)).toEqual([1, 3, 4, 5]);
  });

  it("never folds user messages or ack bubbles carrying cards", () => {
    const withCard = { id: 3, role: "agent" as const, text: ACK, hasCards: true };
    const { visible } = collapseAckFlood([ack(1), { id: 2, role: "user" as const, text: ACK }, withCard, ack(4)]);
    expect(visible.map((b) => b.id)).toEqual([1, 2, 3, 4]);
  });
});
