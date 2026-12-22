import { describe, expect, it } from "vitest";
import { extractFacts, isSafeFact } from "./factExtract";

describe("automatic fact extraction safety", () => {
  it("does not auto-save health or finance details", () => {
    expect(isSafeFact("The user likes treatment for depression")).toBe(false);
    expect(isSafeFact("المستخدم بيحب الكلام عن مرتبه وديونه")).toBe(false);
    expect(extractFacts("I like my salary plan")).toEqual([]);
  });

  it("still extracts ordinary preferences", () => {
    expect(extractFacts("I like mint tea.")).toEqual([
      { content: "The user likes mint tea", kind: "preference" },
    ]);
  });
});
