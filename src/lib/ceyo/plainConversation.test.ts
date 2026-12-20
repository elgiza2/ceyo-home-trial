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
