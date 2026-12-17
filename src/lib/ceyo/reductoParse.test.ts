import { describe, expect, it } from "vitest";
import { isReductoDocument, mapReductoChunks } from "./reductoParse.server";
describe("reducto", () => {
  it("maps chunks to markdown", () => {
    expect(mapReductoChunks({ result: { chunks: [{ content: "# A" }, { content: "B" }, { content: " " }] } })).toBe("# A\n\nB");
    expect(mapReductoChunks({})).toBe("");
  });
  it("recognizes document extensions", () => {
    expect(isReductoDocument("invoice.PDF")).toBe(true);
    expect(isReductoDocument("sheet.xlsx")).toBe(true);
    expect(isReductoDocument("notes.txt")).toBe(false);
  });
});
