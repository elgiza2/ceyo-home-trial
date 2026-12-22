import { afterEach, describe, expect, it, vi } from "vitest";
import { runAgentLoop } from "./agentLoop.server";
import {
  isMultiStepTask, looksLikeContinuationAsk, looksLikeContinuationPromise,
  serverDirectSearch, unfinishedPlanSteps,
} from "./selfHealing";

/** Long multi-step completion: no stopping mid-task, no fake completion,
 *  recovery after provider failure (live Dec 15 long-task failures). */
function reply(delta: object, finishReason?: string) {
  return new Response(`data: ${JSON.stringify({ choices: [{ delta, ...(finishReason ? { finish_reason: finishReason } : {}) }] })}\n\ndata: [DONE]\n\n`);
}
const toolReply = (name: string, args: object = {}, id = "c1") =>
  reply({ tool_calls: [{ index: 0, id, function: { name, arguments: JSON.stringify(args) } }] });
const def = (name: string) => ({ type: "function", function: { name, parameters: { type: "object", properties: {} } } });

function queueFetch(responses: Array<() => Response>) {
  const fetcher = vi.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error("unexpected extra model step");
    return next();
  });
  vi.stubGlobal("fetch", fetcher);
  return fetcher;
}
function setup() {
  vi.stubEnv("CEREBRAS_API_KEY", "test-only");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
}

describe("multi-step detection (server-direct shortcuts must not hijack)", () => {
  it("detects numbered / long multi-step work", () => {
    expect(isMultiStepTask("1) search AI news\n2) read two sources\n3) compute\n4) save a PDF report")).toBe(true);
    expect(isMultiStepTask("search the web for gold price today")).toBe(false);
    expect(isMultiStepTask("ابحث في الإنترنت عن أحدث أخبار الذكاء الاصطناعي اليوم")).toBe(false);
  });
  it("server-direct search skips multi-step work but keeps simple asks", () => {
    expect(serverDirectSearch("Complete all steps:\n1) Use web_search for latest AI news\n2) read_url two sources\n3) run_code compute\n4) save PDF")).toBeNull();
    expect(serverDirectSearch("search the web for gold price today")?.name).toBe("web_search");
  });
  it("recognises continuation promises, continuation asks and open plan steps", () => {
    expect(looksLikeContinuationPromise("Found the sources. Now I'll search for the prices.")).toBe(true);
    expect(looksLikeContinuationPromise("لقيت المصادر. دلوقتي هبحث عن الأسعار.")).toBe(true);
    // Live Dec 19 (twice): promise-only final, Arabic \b never matched.
    expect(looksLikeContinuationPromise("تمام يا مستر تومي، كنت تقصد منصة Vercel للنشر، وضحت الصورة. عشان أربط مستودع Notcoin Reward Garden بـ Vercel وأبدأ النشر، هجهز البيئة وأربط المشروع بحسابك على Vercel عشان نرفع الكود فوراً. هبدأ في الخطوات دي دلوقتي وأبلغك بالنتيجة فور انتهائها.")).toBe(true);
    expect(looksLikeContinuationPromise("أنا في انتظار تأكيدك للمنصة الصحيحة لأبدأ التنفيذ الفعلي وأوافيك بالنتيجة الموثقة.")).toBe(true);
    expect(looksLikeContinuationPromise("I'll link the repo and deploy it, and report back when it is done.")).toBe(true);
    expect(looksLikeContinuationPromise("تم الربط والنشر، والموقع شغال على الرابط ده.")).toBe(false);
    expect(looksLikeContinuationPromise("Here is the finished report with all the numbers.")).toBe(false);
    expect(looksLikeContinuationAsk("Shall I continue with the rest?")).toBe(true);
    expect(looksLikeContinuationAsk("أكمل الشغل؟")).toBe(true);
    expect(looksLikeContinuationAsk("Which city should the report cover?")).toBe(false);
    expect(unfinishedPlanSteps(["[x] Research", "[ ] Report", "File"])).toEqual(["[ ] Report", "File"]);
  });
});

describe("agent loop completion", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("does not accept a final while plan deliverables are unchecked", async () => {
    setup();
    const work = vi.fn(async () => "part B evidence");
    queueFetch([
      () => toolReply("update_plan", { steps: ["[x] Research", "[ ] Report file"] }),
      () => reply({ content: "Research is done, here is a summary of part A." }),
      () => toolReply("work_tool", {}, "c2"),
      () => toolReply("update_plan", { steps: ["[x] Research", "[x] Report file"] }, "c3"),
      () => reply({ content: "Finished: the research is complete and the report file deliverable is both done and ready above." }),
      () => reply({ content: "Finished: the research is complete and the report file deliverable is both done and ready above." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "Build the full research analysis and complete every part of it" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [{ name: "work_tool", def: def("work_tool"), run: work }] });
    expect(work).toHaveBeenCalledTimes(1);
    expect(result).toContain("both done");
  });

  it("continues after a promise-only progress note instead of ending", async () => {
    setup();
    const work = vi.fn(async () => "evidence");
    queueFetch([
      () => toolReply("update_plan", { steps: ["[x] First part", "[x] Rest"] }),
      () => toolReply("work_tool", {}, "c0"),
      () => reply({ content: "Got the first part. Now I'll search for the rest." }),
      () => toolReply("work_tool", {}, "c2"),
      () => reply({ content: "All parts are complete with the evidence above." }),
      () => reply({ content: "All parts are complete with the evidence above." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "Create a complete analysis of this topic" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [{ name: "work_tool", def: def("work_tool"), run: work }] });
    expect(work).toHaveBeenCalledTimes(2);
    expect(result).toContain("complete");
  });

  it("rejects asking permission to continue and keeps working", async () => {
    setup();
    const ask = vi.fn(async () => JSON.stringify({ type: "ceyo.widget", widget: "question", data: {} }));
    const work = vi.fn(async () => "evidence");
    queueFetch([
      () => toolReply("ask_user", { question: "Shall I continue with the rest?", options: ["Yes", "No"] }),
      () => toolReply("work_tool", {}, "c2"),
      () => reply({ content: "Done — the whole task is finished." }),
      () => reply({ content: "Done — the whole task is finished." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "Create a complete analysis of this topic" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [
        { name: "ask_user", def: def("ask_user"), run: ask },
        { name: "work_tool", def: def("work_tool"), run: work },
      ] });
    expect(ask).not.toHaveBeenCalled();
    expect(work).toHaveBeenCalledTimes(1);
    expect(result).toContain("finished");
  });

  it("provider retry budget resets after a successful step in a long task", async () => {
    setup();
    const work = vi.fn(async () => "evidence");
    const tooLarge = () => new Response(JSON.stringify({ error: "context too large" }), { status: 413 });
    queueFetch([
      tooLarge, tooLarge,
      () => toolReply("update_plan", { steps: ["[x] Analysis"] }),
      tooLarge, tooLarge,
      () => toolReply("work_tool", {}, "c9"),
      () => reply({ content: "Finished after recovering twice." }),
      () => reply({ content: "Finished after recovering twice." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "Create a complete analysis of this topic" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [{ name: "work_tool", def: def("work_tool"), run: work }] });
    expect(work).toHaveBeenCalledTimes(1);
    expect(result).toContain("recovering twice");
  }, 30_000);

  it("refuses a tool call whose arguments were truncated at the output limit", async () => {
    setup();
    const work = vi.fn(async () => "evidence");
    queueFetch([
      () => reply({ tool_calls: [{ index: 0, id: "c1", function: { name: "work_tool", arguments: "{\"big\":\"" } }] }, "length"),
      () => toolReply("work_tool", { big: "complete" }, "c2"),
      () => reply({ content: "Finished with the complete call." }),
      () => reply({ content: "Finished with the complete call." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "Create a complete analysis of this topic" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [{ name: "work_tool", def: def("work_tool"), run: work }] });
    expect(work).toHaveBeenCalledTimes(1);
    expect(work).toHaveBeenCalledWith({ big: "complete" }, expect.any(AbortSignal));
    expect(result).toContain("complete call");
  });

  it("sends a give-up final back for another route after an empty (ok-status) search", async () => {
    setup();
    const empty = vi.fn(async () => "No results found");
    const work = vi.fn(async () => "real evidence from another route");
    queueFetch([
      () => toolReply("update_plan", { steps: ["[ ] Analysis"] }),
      () => toolReply("search_thing", {}, "c0"),
      () => reply({ content: "I couldn't complete this. Please try again later." }),
      () => toolReply("work_tool", {}, "c2"),
      () => toolReply("update_plan", { steps: ["[x] Analysis"] }, "c3"),
      () => reply({ content: "Finished using the other route's evidence." }),
      () => reply({ content: "Finished using the other route's evidence." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "Create a complete analysis of this topic" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [
        { name: "search_thing", def: def("search_thing"), run: empty },
        { name: "work_tool", def: def("work_tool"), run: work },
      ] });
    expect(work).toHaveBeenCalledTimes(1);
    expect(result).toContain("other route");
  });

  it("promise-only final after a name correction still executes (live Dec 19)", async () => {
    setup();
    const search = vi.fn(async () => "Vercel docs");
    const work = vi.fn(async () => "linked and deployed, verified live");
    queueFetch([
      () => toolReply("web_search", {}, "c0"),
      () => reply({ content: "تمام، كنت تقصد Vercel. هجهز البيئة وأربط المشروع بحسابك عشان نرفع الكود فوراً. هبدأ في الخطوات دي دلوقتي وأبلغك بالنتيجة فور انتهائها." }),
      () => toolReply("work_tool", {}, "c2"),
      () => reply({ content: "تم الربط والنشر واتأكدت إن الموقع شغال." }),
      () => reply({ content: "تم الربط والنشر واتأكدت إن الموقع شغال." }),
    ]);
    const result = await runAgentLoop("Partner",
      [{ role: "user", content: "اربط المشروع بـ Vercel وانشره" }, { role: "assistant", content: "تقصد Veracle؟" }, { role: "user", content: "Vercal" }],
      () => {}, new AbortController().signal, async () => [],
      { extras: [
        { name: "web_search", def: def("web_search"), run: search },
        { name: "work_tool", def: def("work_tool"), run: work },
      ] });
    expect(work).toHaveBeenCalledTimes(1);
    expect(result).toContain("تم الربط");
    expect(result).not.toContain("لسه ما اتنفذش");
  });
});
