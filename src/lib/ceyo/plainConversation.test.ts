import { describe, expect, it } from "vitest";
import { isPlainConversation } from "./selfHealing";
import { detectActionRequest } from "./taskReliability";
describe("plain conversation never creates/resumes a task", () => {
  it.each(["hello","Hi","سلام","السلام عليكم","ازيك","شكرا","thanks","تمام"])("%s is conversation", (t) => {
    expect(isPlainConversation(t)).toBe(true);
    expect(detectActionRequest(t).isAction).toBe(false);
  });
  it.each(["hello, build me a website","سلام اعمل موقع","search for news","ابحث عن الأخبار","كمل المهمة"])("%s is not plain", (t) => {
    expect(isPlainConversation(t)).toBe(false);
  });
});
import { isExplicitContinuation, isExplicitCancel } from "./selfHealing";
import { looksLikeCancelRequest } from "./taskReliability";
import { detectCardIntent } from "./cardIntent";
describe("old tasks never resurrect (Dec 20 screenshots)", () => {
  it("cancel old task detected in Egyptian spelling", () => {
    expect(looksLikeCancelRequest("انا ربطته ، وقف المهمه القديمه")).toBe(true);
    expect(isExplicitCancel("وقف المهمه القديمه")).toBe(true);
    expect(detectActionRequest("وقف المهمه القديمه").cancel).toBe(true);
  });
  it("new request is not continuation", () => {
    expect(isExplicitContinuation("افتح الواتس ف تليفوني")).toBe(false);
    expect(isExplicitContinuation("كمل المهمة")).toBe(true);
  });
  it("no irrelevant card for phone/open/stop", () => {
    expect(detectCardIntent("افتح الواتس ف تليفوني")).toBeNull();
    expect(detectCardIntent("وقف المهمه القديمه")).toBeNull();
    expect(detectCardIntent("عايز مطعم حلو")).not.toBeNull();
  });
});

describe("Dec 31 weird replies", () => {
  it("هلا is plain conversation, no pre-reply", () => {
    for (const t of ["هلا", "هلا والله", "يا هلا", "هلا بيك"]) expect(isPlainConversation(t)).toBe(true);
  });
});
