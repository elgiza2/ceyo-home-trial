import { describe, expect, it } from "vitest";
import {
  fileDeliveryGapNote,
  hasExecutionEvidence,
  requiredExecutionCategory,
  toolRecordFromResult,
} from "./taskReliability";

/**
 * Execution-to-end gate detection: a do-it ask needs matching tool
 * evidence (file/send/publish/book/code/routine/media/action) before
 * any final may stand. Pure conversation and in-chat text deliverables
 * must never be gated.
 */
describe("requiredExecutionCategory", () => {
  it.each([
    ["اعمل لي ملف تقرير PDF عن المبيعات", "file"],
    ["اعمل فعليا ملف نصي اسمه LIVE126.txt جواه الكود LIVE126-OK وابعت الملف نفسه هنا جاهز للتنزيل. نفذ بالكمبيوتر لحد ما يخلص، وردك النهائي يكون واحد نضيف فيه النتيجة والملف بس.", "file"],
    ["Create a text file named LIVE126EN.txt containing only the code LIVE126EN-OK. Execute it on your computer and deliver the actual file here ready to download. Do not just reply with the code in text.", "file"],
    ["ابعت الملف نفسه هنا جاهز للتنزيل", "file"],
    ["نفذ الكود ده وشغل البرنامج", "code_run"],
    // Live Jan 1 gap: Arabic compute with explicit no-file. The negated
    // ملف used to classify "file" (execute verb + word ملف), so the gate
    // demanded a Library file and the bot re-delivered the previous file
    // instead of answering 221 and 30 in chat.
    ["شغّل بالكمبيوتر واحسب 17×13 و23+7، وقولي النتيجتين بس — من غير ملف", "code_run"],
    ["run it on the computer and calculate 17*13 and 23+7, just tell me the two results, no file", "code_run"],
    ["شغّل كود بايثون يحسب 5 في 5 وقولي الناتج من غير ما تعمل ملف", "code_run"],
    ["اعمل جدول بيانات Excel بالمصاريف", "file"],
    ["جهز عرض تقديمي عن المشروع", "file"],
    ["ابعت إيميل لعميل بقول فيه إن الشغل خلص", "send"],
    ["send this report to the client by email", "send"],
    ["انشر البوست الجديد على لينكدإن", "publish"],
    ["deploy the website to production", "publish"],
    ["احجزلي طيران للقاهرة يوم الخميس", "book"],
    ["book a table for two tonight", "book"],
    ["شغل الكود ده ببايثون وقولي الناتج", "code_run"],
    ["run this python script and show me the output", "code_run"],
    ["ذكرني كل يوم الساعة 9 أراجع الإيميلات", "routine"],
    ["اعمل فيديو قصير عن المنتج", "media"],
    ["ابني موقع لمتجري واعرضهولي", "action"],
    ["صلح الكود بتاع المشروع ده", "action"],
  ])("%j -> %s", (text, expected) => {
    expect(requiredExecutionCategory(text)).toBe(expected);
  });

  it.each([
    "اكتب لي مسودة إيميل أشكره فيها", // draft in chat, not a send
    "اشرح لي يعني ايه تسويق بالمحتوى",
    "إيه رأيك في الفكرة دي؟",
    "لخص المقال ده في سطرين",
    "what is the capital of France?",
    "tell me a joke",
    "قولي رأيك في الفكرة دي من غير ملف", // explicit no-file, nothing to execute
  ])("%j needs no execution evidence", (text) => {
    expect(requiredExecutionCategory(text)).toBeNull();
  });
});

describe("hasExecutionEvidence", () => {
  const ok = (name: string, result: unknown = "done") => toolRecordFromResult(name, "ok", result);

  it("search/read/plan never count as execution", () => {
    const ledger = [ok("web_search", "[a](https://example.com)"), ok("read_url", "page text"), ok("update_plan", "Plan saved.")];
    for (const cat of ["file", "send", "publish", "book", "code_run", "routine", "media", "action"] as const) {
      expect(hasExecutionEvidence(cat, ledger)).toBe(false);
    }
  });

  it("file needs a verified Library file record, not sandbox writes", () => {
    expect(hasExecutionEvidence("file", [ok("run_code", "wrote /home/user/x.pdf")])).toBe(false);
    expect(hasExecutionEvidence("file", [ok("file_editor", "saved")])).toBe(false);
    const saved = toolRecordFromResult("export_file", "ok", JSON.stringify({ type: "ceyo.file", id: "f1", name: "x.pdf" }));
    expect(hasExecutionEvidence("file", [saved])).toBe(true);
  });

  it("code_run needs a real run_code or calculate; action accepts computer work", () => {
    expect(hasExecutionEvidence("code_run", [ok("run_code", "42")])).toBe(true);
    // Exact-math asks run for real through calculate (server-direct);
    // that is genuine execution evidence for a compute/no-file ask.
    expect(hasExecutionEvidence("code_run", [ok("calculate", "42")])).toBe(true);
    expect(hasExecutionEvidence("action", [ok("run_code", "built ok")])).toBe(true);
    expect(hasExecutionEvidence("action", [ok("file_editor", "edited main.ts")])).toBe(true);
    expect(hasExecutionEvidence("action", [ok("git", "committed abc123")])).toBe(true);
  });

  it("send/publish/book accept their category or a generic action", () => {
    expect(hasExecutionEvidence("send", [ok("request_integration_action", "sent")])).toBe(true);
    expect(hasExecutionEvidence("publish", [ok("publish_website", "https://example.com")])).toBe(true);
    expect(hasExecutionEvidence("book", [ok("browser", "booking confirmed")])).toBe(true);
    expect(hasExecutionEvidence("send", [ok("publish_website", "live")])).toBe(false);
  });

  it("failed or approval-pending records are not evidence", () => {
    const failed = toolRecordFromResult("run_code", "error", "boom");
    expect(hasExecutionEvidence("code_run", [failed])).toBe(false);
    const pending = toolRecordFromResult("request_integration_action", "ok", JSON.stringify({ widget: "integration_approval" }));
    expect(hasExecutionEvidence("send", [pending])).toBe(false);
  });

  it("routine and media need their own tools", () => {
    expect(hasExecutionEvidence("routine", [ok("create_routine", "created")])).toBe(true);
    expect(hasExecutionEvidence("routine", [ok("web_search", "x")])).toBe(false);
    expect(hasExecutionEvidence("media", [ok("create_video_montage", "rendered")])).toBe(true);
    expect(hasExecutionEvidence("media", [ok("web_search", "x")])).toBe(false);
  });
});

describe("fileDeliveryGapNote", () => {
  const savedFile = toolRecordFromResult("save_file", "ok", JSON.stringify({ type: "ceyo.file", id: "f1", name: "x.txt" }));
  const sandboxOnly = toolRecordFromResult("run_code", "ok", "wrote /home/user/x.txt");

  it("flags a file-ready claim with no delivered file behind it", () => {
    const note = fileDeliveryGapNote({ text: "Done — your file is ready above.", ledger: [sandboxOnly], attached: 0, lang: "en" });
    expect(note).toContain("wasn't actually attached");
  });

  it("flags it in Arabic too", () => {
    const note = fileDeliveryGapNote({ text: "خلصت، الملف جاهز فوق.", ledger: [], attached: 0, lang: "ar" });
    expect(note).toContain("ما اترفقش");
  });

  it("stays silent when the sweep attached a file or the ledger proves one", () => {
    expect(fileDeliveryGapNote({ text: "file is ready", ledger: [], attached: 1, lang: "en" })).toBeNull();
    expect(fileDeliveryGapNote({ text: "file is ready", ledger: [savedFile], attached: 0, lang: "en" })).toBeNull();
  });

  it("stays silent when the final makes no file claim", () => {
    expect(fileDeliveryGapNote({ text: "Here is the summary you asked for.", ledger: [sandboxOnly], attached: 0, lang: "en" })).toBeNull();
    expect(fileDeliveryGapNote({ text: "I haven't actually executed this yet, so I won't say it's done.", ledger: [], attached: 0, lang: "en" })).toBeNull();
  });
});
