import { describe, expect, it } from "vitest";
import {
  evaluateExactInteger, extractCalculations, extractCodeRunRequest,
  forcedToolCandidates, parseRoutineRequest, salvageAnswerText, sanitizeEvidenceForUser,
  wantsCalculation, wantsCodeRun, wantsRoutine,
} from "./selfHealing";
import { completionGate, detectCompletionClaims } from "./taskReliability";
import { filterStaleNews, formatSearchResults, sortFreshFirst } from "./searchSources";
import { chatDiag } from "./chatDiag";

describe("server-direct code run (live Dec 15 invented output)", () => {
  it("extracts a pasted fenced block + run ask verbatim", () => {
    const ask = "شغّل الكود ده وقولي الناتج:\n```python\nprint(sum(range(1, 46)))\n```";
    expect(wantsCodeRun(ask)).toBe(true);
    expect(extractCodeRunRequest(ask)).toEqual({ code: "print(sum(range(1, 46)))", language: "python" });
  });
  it("write+run without a block forces run_code instead of inventing output", () => {
    expect(forcedToolCandidates("اكتب كود بايثون يجمع الأرقام من 1 ل 45 وشغّله وقولي الناتج")).toEqual(["run_code"]);
    expect(extractCodeRunRequest("اكتب كود بايثون وشغّله")).toBeNull();
  });
  it("explaining code is not a run ask", () => {
    expect(wantsCodeRun("اشرحلي الكود ده بيشتغل ازاي")).toBe(false);
    expect(forcedToolCandidates("ازيك عامل ايه")).toEqual([]);
  });
  it("blocks a run-output claim with no run_code in the ledger", () => {
    expect(detectCompletionClaims("الناتج من التشغيل هو 1060")).toContain("code_run");
    const blocked = completionGate({ text: "الناتج من التشغيل هو 1060", ledger: [], actionAsk: true, lang: "ar" });
    expect(blocked.allowed).toBe(false);
    const ok = completionGate({ text: "الناتج من التشغيل هو 1035", ledger: [{ name: "run_code", status: "ok" }], actionAsk: true, lang: "ar" });
    expect(ok.allowed).toBe(true);
    // A search never proves code ran.
    const wrong = completionGate({ text: "الناتج من التشغيل هو 1060", ledger: [{ name: "web_search", status: "ok" }], actionAsk: true, lang: "ar" });
    expect(wrong.allowed).toBe(false);
  });
});

describe("server-direct routine (live Dec 15 invented reminder)", () => {
  it("parses an Arabic daily reminder with clock time", () => {
    const r = parseRoutineRequest("فكرني كل يوم الساعة 9 الصبح أشرب ميه");
    expect(r).not.toBeNull();
    expect(r!.interval_hours).toBe(24);
    expect(r!.time_of_day).toBe("09:00");
    expect(r!.title.split(/\s+/)).toHaveLength(4);
    expect(r!.goal.split(/\s+/)).toHaveLength(6);
    expect(r!.goal).toContain("ميه");
  });
  it("parses weekly + weekday + evening, and minute intervals", () => {
    const w = parseRoutineRequest("اعمل روتين كل أسبوع يوم الاتنين الساعة 6 مساء أراجع المبيعات");
    expect(w!.interval_hours).toBe(168);
    expect(w!.day_of_week).toBe(1);
    expect(w!.time_of_day).toBe("18:00");
    const m = parseRoutineRequest("فكرني كل 30 دقيقة أقوم أتحرك");
    expect(m!.interval_minutes).toBe(30);
    const en = parseRoutineRequest("remind me every day at 9am to drink water");
    expect(en!.interval_hours).toBe(24);
    expect(en!.time_of_day).toBe("09:00");
    expect(en!.title.split(/\s+/)).toHaveLength(4);
    expect(en!.goal.split(/\s+/)).toHaveLength(6);
  });
  it("one-off reminder is not silently made daily; wake-up is not a routine", () => {
    expect(parseRoutineRequest("فكرني بكرة الساعة 9 أكلم أحمد")).toBeNull();
    expect(wantsRoutine("صحيني بكرة الساعة 7")).toBe(false);
    expect(wantsRoutine("اكتب تقرير عن روتين يومي صحي")).toBe(false);
    expect(parseRoutineRequest("اكتب تقرير عن روتين يومي صحي")).toBeNull();
  });
  it("blocks a created-reminder claim with no routine tool in the ledger", () => {
    expect(detectCompletionClaims("تم إنشاء تذكير وروتين يومي")).toContain("routine");
    expect(completionGate({ text: "تم إنشاء تذكير وروتين يومي", ledger: [], actionAsk: true, lang: "ar" }).allowed).toBe(false);
    expect(completionGate({ text: "تم إنشاء تذكير وروتين يومي", ledger: [{ name: "create_routine", status: "ok" }], actionAsk: true, lang: "ar" }).allowed).toBe(true);
  });
});

describe("server-direct exact math (live Dec 15 garbled product)", () => {
  it("extracts big multiplication and square root", () => {
    expect(extractCalculations("احسب 654321 × 789")).toEqual(["654321 * 789"]);
    expect(extractCalculations("والجذر التربيعي لـ 144 كام؟")).toEqual(["sqrt(144)"]);
    expect(extractCalculations("احسب 654321×789 والجذر التربيعي لـ 1521")).toEqual(["sqrt(1521)", "654321*789"]);
    expect(extractCalculations("15% من 200 كام")).toEqual(["(15 / 100) * 200"]);
    expect(wantsCalculation("654321 × 789 = ؟")).toBe(true);
  });
  it("does not hijack dates or passing small numbers", () => {
    expect(extractCalculations("اجتماعنا يوم 12/05/2026 الساعة 9")).toEqual([]);
    expect(extractCalculations("عندي 2+2 أسباب")).toEqual([]);
  });
  it("integer math is exact (BigInt), inexact division falls back", () => {
    expect(evaluateExactInteger("654321 * 789")).toBe("516259269");
    expect(evaluateExactInteger("99999999999999999 * 88888888888888888")).toBe("8888888888888888711111111111111112");
    expect(evaluateExactInteger("(10 + 5) * 3")).toBe("45");
    expect(evaluateExactInteger("7 / 2")).toBeNull();
    expect(evaluateExactInteger("sqrt(144)")).toBeNull();
  });
});

describe("news freshness (live Dec 15: 2023 as today's news)", () => {
  const now = Date.parse("2026-12-15T12:00:00Z");
  const rows = [
    { title: "old story", url: "https://a.example/old", snippet: "", date: "2023-05-01" },
    { title: "fresh story", url: "https://b.example/fresh", snippet: "", date: "2026-12-15" },
    { title: "undated", url: "https://c.example/x", snippet: "" },
  ];
  it("sorts newest first and drops stale when fresh exists", () => {
    expect(sortFreshFirst(rows).map((r) => r.title)).toEqual(["fresh story", "old story", "undated"]);
    expect(filterStaleNews(rows, 14, now).map((r) => r.title)).toEqual(["fresh story", "undated"]);
  });
  it("labels every source date and marks old ones OLD", () => {
    const out = formatSearchResults(rows, now);
    expect(out).toContain("Date: 2026-12-15");
    expect(out).toContain("Date: 2023-05-01 (OLD");
    expect(out).toContain("never present as today's/latest news");
  });
  it("keeps all-old results but labelled, never silently fresh", () => {
    const onlyOld = [rows[0]];
    expect(filterStaleNews(onlyOld, 14, now)).toHaveLength(1);
    expect(formatSearchResults(onlyOld, now)).toContain("(OLD");
  });
});

describe("salvage + diag", () => {
  it("salvage delivers evidence honestly, no completion claim", () => {
    const text = salvageAnswerText({
      lang: "ar", fileRequested: true,
      evidence: [{ name: "news_search", result: "- [1] خبر\n  URL: https://a.example/1" }],
    });
    expect(text).toContain("مقدرتش أكمل");
    expect(text).toContain("https://a.example/1");
    expect(detectCompletionClaims(text)).not.toContain("file");
  });
  it("salvage never leaks raw source/instruction text or asks to continue (Dec 19 bot B)", () => {
    const raw = "[Server already ran the real web_search for this request. Results:\n- [1] Real Title\n  URL: https://a.example/1\nAnswer ONLY from those sources, cite them as [title](URL), never invent headlines.]\nSelf-check (attempt 1/3): read the error";
    const text = salvageAnswerText({ lang: "en", evidence: [{ name: "web_search", result: raw }] });
    expect(text).toContain("[Real Title](https://a.example/1)");
    expect(text).not.toMatch(/Server already ran|Answer ONLY|never invent|Self-check|say "continue"/i);
  });
  it("sanitizer drops JSON payloads and internal lines, keeps short real results", () => {
    expect(sanitizeEvidenceForUser("run_code", '{"stdout":"secret-shape"}')).toBe("");
    expect(sanitizeEvidenceForUser("calculate", "654321 * 789 = 516259269\nDo not repeat it.")).toBe("654321 * 789 = 516259269");
  });
  it("did-not-complete classifies as empty_answer for logs/metadata", () => {
    expect(chatDiag(new Error("The agent did not complete an answer. No success was recorded."))).toContain("diag: empty_answer");
  });
});

describe("completion gate in-chat delivery (live Dec 15 quiz card)", () => {
  it("show_card / generate_image satisfy a sent-it claim about this chat", () => {
    expect(completionGate({ text: "Done — I sent you the quiz card above.", ledger: [{ name: "show_card", status: "ok" }], actionAsk: true, lang: "en" }).allowed).toBe(true);
    expect(completionGate({ text: "I sent it, enjoy the picture!", ledger: [{ name: "generate_image", status: "ok" }], actionAsk: true, lang: "en" }).allowed).toBe(true);
    // A search still never proves a send.
    expect(completionGate({ text: "I sent it to her.", ledger: [{ name: "web_search", status: "ok" }], actionAsk: true, lang: "en" }).allowed).toBe(false);
  });
});
