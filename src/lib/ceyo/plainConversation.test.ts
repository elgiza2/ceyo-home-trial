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
import { isExplicitContinuation, isExplicitCancel, planMatchesLatestTask } from "./selfHealing";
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

describe("bare continue never resurrects a stale stored plan (live Jan 1)", () => {
  const staleBrowserPlan = ["[~] Open example.org in the browser", "[ ] Report the exact page title"];
  it("drops the old browser plan when the latest exchange is a named text file", () => {
    expect(planMatchesLatestTask(staleBrowserPlan, [
      "Use your computer to actually create a text file named LIVE141EN.txt containing exactly this text: LIVE141EN-OK. Deliver the actual file here ready to download.",
      "I ran into a technical issue while trying to create the file. Please say continue so I can finish creating LIVE141EN.txt for you.",
    ])).toBe(false);
  });
  it("keeps the plan when the latest ask is that same browser task", () => {
    expect(planMatchesLatestTask(staleBrowserPlan, [
      "Use your computer browser to open https://example.com and tell me the exact page title.",
    ])).toBe(true);
  });
  it("keeps a plan that names the current artifact", () => {
    expect(planMatchesLatestTask(["[~] Create LIVE141EN.txt on the computer", "[ ] Deliver the file"], [
      "create a text file named LIVE141EN.txt",
    ])).toBe(true);
  });
  it("keeps generic-step plans and rejects fully completed ones", () => {
    expect(planMatchesLatestTask(["[ ] Create the file", "[ ] Finish"], ["create the file please"])).toBe(true);
    expect(planMatchesLatestTask(["[x] Open example.org"], ["open example.org"])).toBe(false);
  });
});
