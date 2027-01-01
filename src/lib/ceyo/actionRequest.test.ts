import { describe, expect, it } from "vitest";
import { looksLikeActionRequest, forcedToolCandidates, serverDirectSearch, isFileRequest, wantsPdf, isExactShortFileContent, requestedFileName } from "./selfHealing";
import { detectCompletionClaims } from "./taskReliability";
import { rotateChain, STREAM_FIRST_CHUNK_MS, STREAM_STALL_MS } from "./agentLoop.server";

describe("looksLikeActionRequest", () => {
  it("detects requests to do something", () => {
    expect(looksLikeActionRequest("Search the web for today's tech news")).toBe(true);
    expect(looksLikeActionRequest("ابحثلي عن أسعار الذهب النهارده")).toBe(true);
    expect(looksLikeActionRequest("اعملي ملف PDF بخطة الإطلاق")).toBe(true);
    expect(looksLikeActionRequest("open https://example.com and tell me the title")).toBe(true);
  });
  it("leaves plain conversation alone", () => {
    expect(looksLikeActionRequest("ازيك عامل ايه")).toBe(false);
    expect(looksLikeActionRequest("hi, how are you?")).toBe(false);
    expect(looksLikeActionRequest("ok")).toBe(false);
  });
});

describe("forcedToolCandidates (live Dec 15 invented news/file)", () => {
  it("forces news search for latest-news requests", () => {
    expect(forcedToolCandidates("ابحث في الإنترنت عن أحدث أخبار الذكاء الاصطناعي اليوم")).toEqual(["news_search", "web_search"]);
  });
  it("forces a file tool for file requests", () => {
    expect(forcedToolCandidates("اعمل ملف تقرير نصي عن فوائد شرب الماء واحفظه")).toContain("run_code");
    expect(forcedToolCandidates("اعملي ملف PDF بخطة الإطلاق")[0]).toBe("generate_pdf");
  });
  it("leaves writing/chat alone", () => {
    expect(forcedToolCandidates("اكتب تقرير كامل عن سمكة التونة")).toEqual([]);
    expect(forcedToolCandidates("ازيك عامل ايه")).toEqual([]);
  });
  it("server-direct search plan executes before the model", () => {
    expect(serverDirectSearch("ابحث في الإنترنت عن أحدث أخبار الذكاء الاصطناعي اليوم")).toEqual({ name: "news_search", args: { topic: "أحدث أخبار الذكاء الاصطناعي اليوم", lang: "ar" } });
    expect(serverDirectSearch("search the web for gold price today")?.name).toBe("web_search");
    expect(serverDirectSearch("اعمل ملف تقرير عن الماء")).toBeNull();
    expect(serverDirectSearch("ازيك")).toBeNull();
  });
  it("file request detection incl. combined search+file", () => {
    expect(isFileRequest("اعمل ملف تقرير نصي عن فوائد شرب الماء واحفظه")).toBe(true);
    expect(isFileRequest("ابحث عن أحدث الأخبار واعمل ملف تقرير بيها")).toBe(true);
    expect(isFileRequest("اكتب تقرير كامل عن سمكة التونة")).toBe(false);
    expect(isFileRequest("عايز ملف فيه خطة الإطلاق")).toBe(true);
    expect(isFileRequest("اكتب خطة الإطلاق في ملف")).toBe(true);
    expect(isFileRequest("ابحث عن أحدث الأخبار وحطها في ملف")).toBe(true);
    expect(wantsPdf("اعملي ملف PDF بخطة الإطلاق")).toBe(true);
    expect(isFileRequest("ابعت الملف نفسه هنا جاهز للتنزيل")).toBe(true);
  });
  it("Arabic file ask with a code word + run verb still delivers a file first (live Jan 1 gap)", () => {
    const ar = "اعمل فعليا ملف نصي اسمه LIVE126.txt جواه الكود LIVE126-OK وابعت الملف نفسه هنا جاهز للتنزيل. نفذ بالكمبيوتر لحد ما يخلص";
    expect(isFileRequest(ar)).toBe(true);
    expect(forcedToolCandidates(ar)[0]).toBe("save_file");
    expect(requestedFileName(ar)).toBe("LIVE126.txt");
    expect(requestedFileName("اعمل تقرير عن الماء")).toBeNull();
  });
  it("exact short file content is saved as-is, stubs are not", () => {
    const ar = "اعمل فعليا ملف نصي اسمه LIVE126.txt جواه الكود LIVE126-OK وابعت الملف نفسه هنا";
    expect(isExactShortFileContent(ar, "LIVE126-OK")).toBe(true);
    expect(isExactShortFileContent(ar, "تمام هجهزهولك دلوقتي وأبعتهولك")).toBe(false);
    expect(isExactShortFileContent("اعمل ملف تقرير عن الماء", "LIVE126-OK")).toBe(false);
    expect(isExactShortFileContent("create a file containing only the word READY", "READY")).toBe(true);
  });
  it("catches the exact invented claims", () => {
    expect(detectCompletionClaims("لقد قمت بالبحث في الإنترنت ووجدت بعض الأخبار")).toContain("generic");
    expect(detectCompletionClaims("لقد قمت بإنشاء ملف تقرير نصي")).toContain("file");
  });
});

describe("model failover", () => {
  it("rotates the chain after a dead stream", () => {
    expect(rotateChain(["a", "b", "c"], 0)).toEqual(["a", "b", "c"]);
    expect(rotateChain(["a", "b", "c"], 1)).toEqual(["b", "c", "a"]);
    expect(rotateChain(["a", "b", "c"], 4)).toEqual(["b", "c", "a"]);
  });
  it("does not leave the user on a spinner for minutes", () => {
    expect(STREAM_FIRST_CHUNK_MS).toBeLessThanOrEqual(60_000);
    expect(STREAM_STALL_MS).toBeLessThanOrEqual(60_000);
  });
});
