import { describe, expect, it } from "vitest";
import { displayUserText } from "./attachmentDisplay";

describe("displayUserText", () => {
  it("hides the internal read_file instruction, keeps the file name", () => {
    const stored = "summarize this\n\nAttached document: notes.txt; read_file id=abc-123. Read its actual contents before answering.";
    expect(displayUserText(stored)).toBe("summarize this\n\nAttached file: notes.txt");
  });
  it("attachment-only message shows just the file", () => {
    expect(displayUserText("Attached document: a b.pdf; read_file id=x. Read its actual contents before answering.", true))
      .toBe("ملف مرفق: a b.pdf");
  });
  it("leaves normal text untouched", () => {
    expect(displayUserText("hello read_file")).toBe("hello read_file");
  });
});
