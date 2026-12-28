import { describe, expect, it } from "vitest";
import {
  buildTranscript,
  cleanText,
  describeTool,
  extractInlineChoiceCards,
  firstText,
  normalizeArgs,
  orbStateFor,
  threadLanguage,
  type AgentTurn,
  type Lang,
} from "./transcript";
import type { RawEvent } from "./client";

/* ---------- cleanText ---------- */

describe("cleanText", () => {
  it.each([
    ["hello world", "hello world"],
    ["", ""],
    ["   padded   ", "padded"],
    ["a\n\n\n\nb", "a\n\nb"],
    ["a\n\n\n\n\n\nb\n\n\nc", "a\n\nb\n\nc"],
    ["NO_REPLY", ""],
    ["hello\nNO_REPLY\nworld", "hello\n\nworld"],
    ["HEARTBEAT_OK", ""],
    ["[[reply_to:abc]] hello", "hello"],
    ["[[TASK do it]] done", "done"],
    ["[[ALARM 9am]] x", "x"],
    ["[[GOAL run]] x", "x"],
    ["[[APPROVAL yes]] x", "x"],
    ["<!--megsy:{\"type\":\"x\"}--> visible", "visible"],
    ["before <!--megsy:multi\nline\npayload--> after", "before  after"],
    ["<system>secret</system> visible", "visible"],
    ["<system-reminder>note</system-reminder> visible", "visible"],
    ["<internal>hidden</internal> visible", "visible"],
    ["<thinking>draft</thinking> visible", "<thinking>draft</thinking> visible"],
    ["keep <b>bold</b> text", "keep <b>bold</b> text"],
    ["line1\n<system>x</system>\nline2", "line1\n\nline2"],
    ["  [[TASK x]]  ", ""],
    ["multi [[TASK a]] and [[GOAL b]] end", "multi  and  end"],
  ])("cleans %j to %j", (input, expected) => {
    expect(cleanText(input)).toBe(expected);
  });

  it("keeps normal brackets and markdown", () => {
    expect(cleanText("See [the docs](https://example.com) and `code`")).toBe(
      "See [the docs](https://example.com) and `code`",
    );
  });
  it("keeps Arabic text and RTL markers untouched", () => {
    expect(cleanText("مرحبا بالعالم")).toBe("مرحبا بالعالم");
    expect(cleanText("السعر ١٠٠ جنيه")).toBe("السعر ١٠٠ جنيه");
  });
});

/* ---------- firstText ---------- */

describe("firstText", () => {
  it.each([
    [["hello"], "hello"],
    [["  spaced  "], "spaced"],
    [["", "second"], "second"],
    [["   ", "second"], "second"],
    [[42], "42"],
    [[0], "0"],
    [[true], "true"],
    [[false], "false"],
    [[null, undefined, "later"], "later"],
    [[null, undefined], ""],
    [[["a", "b"]], "a"],
    [[["", "b"]], "b"],
    [[{ query: "cats" }], "cats"],
    [[{ q: "dogs" }], "dogs"],
    [[{ text: "hello" }], "hello"],
    [[{ name: "Nora" }], "Nora"],
    [[{ title: "Plan" }], "Plan"],
    [[{ prompt: "draw" }], "draw"],
    [[{ url: "https://x.com" }], "https://x.com"],
    [[{ value: "v" }], "v"],
    [[{ label: "Pick me" }], "Pick me"],
    [[{}, "fallback"], "fallback"],
    [[{ query: "" }, { text: "deep" }], "deep"],
    [[{ nested: { query: "inner" } }], ""],
    [[{ query: ["a", "b"] }], "a"],
  ])("firstText(%j) = %j", (args, expected) => {
    expect(firstText(...args)).toBe(expected);
  });

  it("prefers query over text in the same object", () => {
    expect(firstText({ text: "t", query: "q" })).toBe("q");
  });
  it("walks arrays of objects", () => {
    expect(firstText([{ text: "" }, { title: "T" }])).toBe("T");
  });
});

/* ---------- normalizeArgs ---------- */

describe("normalizeArgs", () => {
  it.each([
    [{ a: 1 }, { a: 1 }],
    [{}, {}],
    [null, {}],
    [undefined, {}],
    [[1, 2], {}],
    ["not json", {}],
    ['{"query":"cats"}', { query: "cats" }],
    ['{"a":1}', { a: 1 }],
    ["42", {}],
    ['"str"', {}],
    [123, {}],
    [true, {}],
  ])("normalizeArgs(%j) = %j", (input, expected) => {
    expect(normalizeArgs(input)).toEqual(expected);
  });

  it("unwraps {id, args:{…}} wrappers (merging over the wrapper, which keeps its own args key)", () => {
    expect(normalizeArgs({ id: "openclaw:core:web_search", args: { query: "cats" } })).toEqual({
      id: "openclaw:core:web_search",
      args: { query: "cats" },
      query: "cats",
    });
  });
  it("unwraps arguments/parameters/input wrappers", () => {
    expect(normalizeArgs({ name: "x", arguments: { q: "1" } })).toEqual({ name: "x", arguments: { q: "1" }, q: "1" });
    expect(normalizeArgs({ tool: "y", parameters: { q: "2" } })).toEqual({ tool: "y", parameters: { q: "2" }, q: "2" });
    expect(normalizeArgs({ vendor: "v", input: { q: "3" } })).toEqual({ vendor: "v", input: { q: "3" }, q: "3" });
  });
  it("does not unwrap when the outer object has no wrapper marker", () => {
    expect(normalizeArgs({ args: { q: "1" } })).toEqual({ args: { q: "1" } });
  });
  it("ignores a non-object inner wrapper", () => {
    expect(normalizeArgs({ id: "x", args: "nope" })).toEqual({ id: "x", args: "nope" });
  });
  it("keeps wrapper fields alongside the merged inner args", () => {
    const out = normalizeArgs({ id: "t", tool_name: "search", args: { query: "q", limit: 3 } });
    expect(out.query).toBe("q");
    expect(out.limit).toBe(3);
    expect(out.tool_name).toBe("search");
  });
});

/* ---------- extractInlineChoiceCards ---------- */

describe("extractInlineChoiceCards", () => {
  it("extracts a simple choice JSON", () => {
    const { text, cards } = extractInlineChoiceCards(
      'Pick one: {"kind":"choice","question":"Pizza or pasta?","options":["Pizza","Pasta"]} thanks',
    );
    expect(text).toBe("Pick one:  thanks");
    expect(cards).toHaveLength(1);
    expect(cards[0].question).toBe("Pizza or pasta?");
    expect(cards[0].options).toEqual(["Pizza", "Pasta"]);
    expect(cards[0].allowFreeText).toBe(true);
    expect(cards[0].answered).toBe(false);
    expect(cards[0].id).toMatch(/^inline-choice-/);
  });
  it("accepts kind question", () => {
    const { cards } = extractInlineChoiceCards('{"kind":"question","question":"Yes?","options":["Yes","No"]}');
    expect(cards).toHaveLength(1);
    expect(cards[0].question).toBe("Yes?");
  });
  it("accepts a choices key and object options with labels", () => {
    const { cards } = extractInlineChoiceCards(
      '{"kind":"choice","title":"Pick","choices":[{"label":"A 🍕"},{"name":"B"},{"title":"C"}]}',
    );
    expect(cards[0].question).toBe("Pick");
    expect(cards[0].options).toEqual(["A 🍕", "B", "C"]);
  });
  it("accepts string options and question from label/text", () => {
    const { cards } = extractInlineChoiceCards('{"kind":"choice","label":"Which?","options":["x","y"]}');
    expect(cards[0].question).toBe("Which?");
  });
  it("respects allow_free_text: false", () => {
    const { cards } = extractInlineChoiceCards(
      '{"kind":"choice","question":"Q","options":["a"],"allow_free_text":false}',
    );
    expect(cards[0].allowFreeText).toBe(false);
  });
  it("caps options at 8", () => {
    const opts = Array.from({ length: 12 }, (_, i) => `o${i}`);
    const { cards } = extractInlineChoiceCards(
      JSON.stringify({ kind: "choice", question: "Q", options: opts }),
    );
    expect(cards[0].options).toHaveLength(8);
    expect(cards[0].options[7]).toBe("o7");
  });
  it("drops empty option labels", () => {
    const { cards } = extractInlineChoiceCards(
      '{"kind":"choice","question":"Q","options":["","a",null,{"label":""}, "b"]}',
    );
    expect(cards[0].options).toEqual(["a", "b"]);
  });
  it("swallows a surrounding ```json fence", () => {
    const { text, cards } = extractInlineChoiceCards(
      'Here:\n```json\n{"kind":"choice","question":"Q","options":["a"]}\n```\nDone.',
    );
    expect(cards).toHaveLength(1);
    expect(text).not.toContain("```");
    expect(text).toContain("Here:");
    expect(text).toContain("Done.");
  });
  it("leaves an incomplete (still streaming) JSON in place", () => {
    const input = 'Pick: {"kind":"choice","question":"Q","options":["a"';
    const { text, cards } = extractInlineChoiceCards(input);
    expect(cards).toHaveLength(0);
    expect(text).toBe(input);
  });
  it("extracts several cards from one reply", () => {
    const { cards, text } = extractInlineChoiceCards(
      '{"kind":"choice","question":"Q1","options":["a"]} then {"kind":"choice","question":"Q2","options":["b","c"]}',
    );
    expect(cards).toHaveLength(2);
    expect(cards[0].question).toBe("Q1");
    expect(cards[1].question).toBe("Q2");
    expect(text).toBe("then");
  });
  it("ignores JSON with no options", () => {
    const { cards, text } = extractInlineChoiceCards('{"kind":"choice","question":"Q","options":[]} end');
    expect(cards).toHaveLength(0);
    expect(text).toContain("end");
  });
  it("ignores non-choice JSON", () => {
    const input = '{"kind":"other","options":["a"]} and {"a":1}';
    const { cards, text } = extractInlineChoiceCards(input);
    expect(cards).toHaveLength(0);
    expect(text).toBe(input);
  });
  it("ignores a choice marker with no opening brace", () => {
    const input = 'the "kind":"choice" text alone';
    const { cards, text } = extractInlineChoiceCards(input);
    expect(cards).toHaveLength(0);
    expect(text).toBe(input);
  });
  it("handles braces and quotes inside option strings", () => {
    const { cards } = extractInlineChoiceCards(
      '{"kind":"choice","question":"Q {braces}","options":["a {b} c","say \\"hi\\""]}',
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].question).toBe("Q {braces}");
    expect(cards[0].options).toEqual(["a {b} c", 'say "hi"']);
  });
  it("is deterministic: same question+options give the same id", () => {
    const input = '{"kind":"choice","question":"Q","options":["a","b"]}';
    expect(extractInlineChoiceCards(input).cards[0].id).toBe(
      extractInlineChoiceCards(input).cards[0].id,
    );
    expect(extractInlineChoiceCards(input.replace('"Q"', '"Q2"')).cards[0].id).not.toBe(
      extractInlineChoiceCards(input).cards[0].id,
    );
  });
  it("returns empty cards for plain text", () => {
    expect(extractInlineChoiceCards("hello world")).toEqual({ text: "hello world", cards: [] });
    expect(extractInlineChoiceCards("")).toEqual({ text: "", cards: [] });
  });
  it("uses an empty question when none is named", () => {
    const { cards } = extractInlineChoiceCards('{"kind":"choice","options":["a"]}');
    expect(cards[0].question).toBe("");
  });
  it("handles Arabic questions and options", () => {
    const { cards, text } = extractInlineChoiceCards(
      '{"kind":"choice","question":"تختار إيه؟","options":["بيتزا","باستا"]} يلا',
    );
    expect(cards[0].question).toBe("تختار إيه؟");
    expect(cards[0].options).toEqual(["بيتزا", "باستا"]);
    expect(text).toBe("يلا");
  });
});

/* ---------- describeTool ---------- */

describe("describeTool", () => {
  const enCases: [string, unknown, string, string][] = [
    ["web_search", { query: "cats" }, "search", "Searched for “cats”"],
    ["web_search", {}, "search", "Searched the web"],
    ["news_search", { query: "Egypt" }, "search", "Searched for “Egypt”"],
    ["exa.search", { query: "x" }, "search", "Searched for “x”"],
    ["apify_search_actors", {}, "search", "Checking available content"],
    ["apify_run", {}, "read", "Checking available content"],
    ["generate_image", {}, "image", "Created an image"],
    ["image_generate", {}, "image", "Created an image"],
    ["generate_video", {}, "video", "Prepared a video"],
    ["create_motion_video", {}, "video", "Making the video (with voiceover)"],
    ["create_full_video", {}, "video", "Making the video (with voiceover)"],
    ["make_promo_video", {}, "video", "Making the video (with voiceover)"],
    ["create_voiceover", {}, "video", "Recording the voiceover"],
    ["generate_pdf", {}, "file", "Making the PDF"],
    ["ask_user", {}, "ask", "Asked you a question"],
    ["create_task", { title: "Call mom" }, "task", "Added a task: Call mom"],
    ["create_task", {}, "task", "Added a task: "],
    ["update_plan", {}, "plan", "Updated the plan"],
    ["spawn_helper", { task: "research" }, "helper", "Started a helper: research"],
    ["subagent_run", {}, "helper", "Started a helper agent"],
    ["sessions_send", { message: "hi" }, "helper", "Started a helper: hi"],
    ["fetch_url", { url: "https://example.com/page" }, "read", "Read example.com"],
    ["web_fetch", { url: "https://www.bbc.com/news" }, "read", "Read bbc.com"],
    ["read_contents", { url: "https://x.org" }, "read", "Read x.org"],
    ["browser_navigate", { url: "https://example.com" }, "browse", "Opened example.com"],
    ["browser_click", { action: "click", text: "Buy now" }, "browse", "Clicked “Buy now”"],
    ["browser_click", { action: "click" }, "browse", "Clicked on the page"],
    ["browser_type", { action: "type", text: "hello" }, "browse", "Typed “hello”"],
    ["browser_fill", { action: "fill", value: "x" }, "browse", "Typed “x”"],
    ["browser_scroll", { action: "scroll" }, "browse", "Scrolled the page"],
    ["browser_snapshot", { action: "snapshot" }, "browse", "Looked at the page"],
    ["browser_screenshot", { action: "screenshot" }, "browse", "Looked at the page"],
    ["run_python", {}, "python", "Ran Python"],
    ["code_interpreter", {}, "python", "Ran Python"],
    ["exec", { command: "python script.py" }, "python", "Ran Python"],
    ["memory_search", {}, "search", "Searched the web"],
    ["recall", {}, "memory", "Checked memory"],
    ["gmail_fetch", {}, "read", "Read "],
    ["send_mail", {}, "email", "Worked on email"],
    ["calendar_list", {}, "calendar", "Checked the calendar"],
    ["create_event", {}, "calendar", "Checked the calendar"],
    ["map_search", {}, "search", "Searched the web"],
    ["find_place", {}, "map", "Looked up a place"],
    ["run_sql", {}, "data", "Analyzed data"],
    ["read_csv", {}, "data", "Analyzed data"],
    ["make_chart", {}, "data", "Analyzed data"],
    ["read_file", { path: "/home/user/notes.md" }, "file", "Opened notes.md"],
    ["view", { path: "/a/b.txt" }, "file", "Opened b.txt"],
    ["ls", { path: "/home" }, "file", "Opened home"],
    ["grep_code", { pattern: "TODO" }, "file", "Opened TODO"],
    ["glob", { pattern: "*.ts" }, "file", "Opened *.ts"],
    ["write_code", {}, "code", "Wrote code"],
    ["sandbox_run", {}, "code", "Wrote code"],
    ["deploy_site", {}, "code", "Wrote code"],
    ["exec", { command: "ls -la" }, "command", "ls -la"],
    ["bash", { command: "echo hi" }, "command", "echo hi"],
    ["shell", {}, "command", "Ran a command"],
    ["exec", { title: "Install deps", command: "npm i" }, "command", "Install deps"],
    ["exec", { command: 'web.search query="gold price"' }, "search", "Searched for “gold price”"],
    ["exec", { command: "web.search query=gold" }, "search", "Searched for “gold”"],
    ["write_file", { path: "/a/b.md" }, "edit", "Edited b.md"],
    ["edit_file", { path: "/a/b.md" }, "edit", "Edited b.md"],
    ["apply_patch", { path: "/a/b.md" }, "edit", "Edited b.md"],
    ["unknown_tool_xyz", {}, "tool", "Used unknown tool xyz"],
    ["some-thing", {}, "tool", "Used some thing"],
    ["read", {}, "file", "Read a file"],
  ];
  it.each(enCases)("en %s -> %s / %j", (name, args, kind, label) => {
    expect(describeTool(name, args, "en")).toEqual({ kind, label });
  });

  const arCases: [string, unknown, string, string][] = [
    ["web_search", { query: "قطط" }, "search", "بحث عن «قطط»"],
    ["web_search", {}, "search", "بحث في الويب"],
    ["apify_run", {}, "read", "براجع المحتوى المتاح"],
    ["generate_image", {}, "image", "عمل صورة"],
    ["generate_video", {}, "video", "جهز فيديو"],
    ["ask_user", {}, "ask", "سألك سؤال"],
    ["create_task", { title: "اتصل بماما" }, "task", "ضاف مهمة: اتصل بماما"],
    ["update_plan", {}, "plan", "حدّث الخطة"],
    ["spawn_helper", { task: "بحث" }, "helper", "شغّل مساعد: بحث"],
    ["fetch_url", { url: "https://example.com" }, "read", "قرأ example.com"],
    ["browser_navigate", { url: "https://example.com" }, "browse", "فتح example.com"],
    ["browser_click", { action: "click", text: "اشتري" }, "browse", "ضغط على «اشتري»"],
    ["browser_type", { action: "type", text: "أهلا" }, "browse", "كتب «أهلا»"],
    ["browser_scroll", { action: "scroll" }, "browse", "نزل في الصفحة"],
    ["run_python", {}, "python", "شغّل بايثون"],
    ["memory_search", {}, "search", "بحث في الويب"],
    ["gmail_fetch", {}, "read", "قرأ "],
    ["calendar_list", {}, "calendar", "راجع التقويم"],
    ["map_search", {}, "search", "بحث في الويب"],
    ["run_sql", {}, "data", "حلّل بيانات"],
    ["read_file", { path: "/home/user/notes.md" }, "file", "فتح notes.md"],
    ["write_code", {}, "code", "كتب كود"],
    ["exec", { command: "ls" }, "command", "ls"],
    ["shell", {}, "command", "شغّل أمر"],
    ["write_file", { path: "/a/b.md" }, "edit", "عدّل b.md"],
    ["unknown_tool_xyz", {}, "tool", "استخدم unknown tool xyz"],
  ];
  it.each(arCases)("ar %s -> %s / %j", (name, args, kind, label) => {
    expect(describeTool(name, args, "ar")).toEqual({ kind, label });
  });

  it("strips vendor prefixes from tool names", () => {
    expect(describeTool("openclaw:core:web_search", { query: "q" }, "en")).toEqual({
      kind: "search",
      label: "Searched for “q”",
    });
    expect(describeTool("ns.web_search", { query: "q" }, "en").kind).toBe("search");
  });
  it("truncates long queries in the label", () => {
    const long = "x".repeat(100);
    const { label } = describeTool("web_search", { query: long }, "en");
    expect(label.length).toBeLessThanOrEqual("Searched for “”".length + 61);
    expect(label.endsWith("…”")).toBe(true);
  });
  it("reads wrapped args for the label", () => {
    expect(describeTool("web_search", { id: "x", args: { query: "wrapped" } }, "en").label).toBe(
      "Searched for “wrapped”",
    );
  });
  it("reads a JSON-string query arg", () => {
    expect(describeTool("web_search", '{"query":"json"}', "en").label).toBe('Searched for “json”');
  });
  it("uses the host, not the full URL, for read labels", () => {
    expect(describeTool("web_fetch", { url: "https://sub.example.com/a/b?c=1" }, "en").label).toBe(
      "Read sub.example.com",
    );
  });
  it("falls back to a short string for an unparseable read URL", () => {
    expect(describeTool("web_fetch", { url: "not a url" }, "en").label).toBe("Read not a url");
  });
});

/* ---------- threadLanguage ---------- */

describe("threadLanguage", () => {
  const user = (text: string, id = "1"): RawEvent => ({
    id,
    type: "user.message",
    content: [{ type: "text", text }],
  });
  it.each([
    [[user("hello world")], "en", "en"],
    [[user("مرحبا بالعالم")], "en", "ar"],
    [[user("hello"), user("مرحبا", "2")], "en", "ar"],
    [[user("مرحبا"), user("hello", "2")], "ar", "en"],
    [[user("hello مرحبا")], "en", "ar"],
    [[user("a مرحبا b")], "en", "ar"],
    [[user("12345")], "ar", "ar"],
    [[], "ar", "ar"],
    [[], "en", "en"],
    [[{ id: "x", type: "agent.message", parts: [{ type: "text", text: "مرحبا" }] }], "en", "en"],
    [[{ ...user("مرحبا"), internal: true }], "en", "en"],
    [[user("ab مرحبا cd")], "en", "ar"],
    [[user("ab")], "ar", "en"],
  ])("threadLanguage -> %s", (events, fallback, expected) => {
    expect(threadLanguage(events as RawEvent[], fallback as Lang)).toBe(expected);
  });
  it("skips empty user messages and uses the newest non-empty one", () => {
    expect(
      threadLanguage(
        [user("hello"), { id: "2", type: "user.message", content: [{ type: "text", text: "" }] }],
        "ar",
      ),
    ).toBe("en");
  });
});

/* ---------- orbStateFor ---------- */

describe("orbStateFor", () => {
  const base = (over: Partial<AgentTurn> = {}): AgentTurn => ({
    type: "agent",
    id: "a0",
    steps: [],
    text: "",
    cards: [],
    running: true,
    stopped: false,
    error: null,
    ...over,
  });
  it.each([
    [undefined, true, "thinking"],
    [undefined, false, "idle"],
    [base({ error: "boom" }), true, "error"],
    [base({ error: "boom" }), false, "error"],
    [base(), false, "done"],
    [base({ text: "hello" }), true, "talking"],
    [base({ text: "" }), true, "thinking"],
    [
      base({ steps: [{ id: "s1", kind: "thought", label: "Thinking", status: "active" }] }),
      true,
      "thinking",
    ],
    [
      base({ steps: [{ id: "s1", kind: "search", label: "Searched", status: "active" }] }),
      true,
      "tool",
    ],
    [
      base({
        steps: [
          { id: "s1", kind: "search", label: "Searched", status: "done" },
          { id: "s2", kind: "thought", label: "Thinking", status: "active" },
        ],
      }),
      true,
      "thinking",
    ],
    [
      base({
        steps: [
          { id: "s1", kind: "thought", label: "Thinking", status: "done" },
          { id: "s2", kind: "search", label: "Searched", status: "active" },
        ],
      }),
      true,
      "tool",
    ],
    [base({ steps: [{ id: "s1", kind: "search", label: "x", status: "done" }], text: "hi" }), true, "talking"],
  ])("orbStateFor -> %s", (turn, running, expected) => {
    expect(orbStateFor(turn, running)).toBe(expected);
  });
});

/* ---------- buildTranscript ---------- */

describe("buildTranscript", () => {
  const userEv = (id: string, text: string, extra: Partial<RawEvent> = {}): RawEvent => ({
    id,
    type: "user.message",
    content: [{ type: "text", text }],
    ...extra,
  });
  const textEv = (id: string, text: string, stream = "s1"): RawEvent => ({
    id,
    type: "agent.message",
    parts: [{ type: "text", text, stream_id: stream }],
  });
  const runEv = (id: string): RawEvent => ({ id, type: "session.status_running" });
  const idleEv = (id: string): RawEvent => ({ id, type: "session.status_idle", stop_reason: { type: "end_turn" } });

  it("returns no turns for no events", () => {
    expect(buildTranscript([], "en", false)).toEqual([]);
  });
  it("builds a user turn with text and images", () => {
    const turns = buildTranscript(
      [
        {
          id: "u1",
          type: "user.message",
          content: [
            { type: "text", text: "look at this" },
            { type: "image", source: { type: "url", url: "https://x.com/a.png" } },
            { type: "image", source: { type: "base64", data: "zzz" } },
          ],
        },
      ],
      "en",
      false,
    );
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({ type: "user", id: "u1", text: "look at this", images: ["https://x.com/a.png"] });
  });
  it("skips internal user messages", () => {
    expect(buildTranscript([userEv("u1", "hidden", { internal: true })], "en", false)).toEqual([]);
  });
  it("dedupes events with the same id", () => {
    const turns = buildTranscript([userEv("u1", "hi"), userEv("u1", "hi again")], "en", false);
    expect(turns).toHaveLength(1);
    expect((turns[0] as { text: string }).text).toBe("hi");
  });
  it("builds an agent turn from streamed text", () => {
    const turns = buildTranscript([runEv("r1"), textEv("m1", "Hello "), textEv("m2", "world")], "en", false);
    expect(turns).toHaveLength(1);
    const t = turns[0] as AgentTurn;
    expect(t.type).toBe("agent");
    expect(t.text).toBe("Hello world");
    expect(t.running).toBe(false);
    expect(t.messages).toEqual(["Hello world"]);
  });
  it("keeps the last turn running while running=true", () => {
    const turns = buildTranscript([runEv("r1"), textEv("m1", "Hello")], "en", true);
    expect((turns[0] as AgentTurn).running).toBe(true);
    expect((turns[0] as AgentTurn).text).toBe("Hello");
  });
  it("keeps separate message segments per stream", () => {
    const turns = buildTranscript(
      [textEv("m1", "one", "s1"), textEv("m2", "two", "s2"), textEv("m3", "three", "s1")],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.messages).toEqual(["onethree", "two"]);
    expect(t.text).toBe("onethree\n\ntwo");
  });
  it("cleans internal markers out of agent text", () => {
    const turns = buildTranscript([textEv("m1", "Hi\nNO_REPLY\nthere")], "en", false);
    expect((turns[0] as AgentTurn).text).toBe("Hi\n\nthere");
  });
  it("turns a reasoning part into a thought step with a bold title", () => {
    const turns = buildTranscript(
      [
        { id: "r1", type: "agent.reasoning", part: { type: "reasoning", text: "I will **check prices** first", stream_id: "rs" } },
        textEv("m1", "done"),
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.steps).toHaveLength(1);
    expect(t.steps[0].kind).toBe("thought");
    expect(t.steps[0].status).toBe("done");
    expect(t.steps[0].label).toBe("check prices");
  });
  it("uses the Thinking label while reasoning is active (en and ar)", () => {
    const en = buildTranscript(
      [{ id: "r1", type: "agent.reasoning", part: { type: "reasoning", text: "hmm", stream_id: "rs" } }],
      "en",
      true,
    );
    expect((en[0] as AgentTurn).steps[0].label).toBe("Thinking");
    const ar = buildTranscript(
      [{ id: "r1", type: "agent.reasoning", part: { type: "reasoning", text: "hmm", stream_id: "rs" } }],
      "ar",
      true,
    );
    expect((ar[0] as AgentTurn).steps[0].label).toBe("بيفكر");
  });
  it("skips redacted reasoning", () => {
    const turns = buildTranscript(
      [{ id: "r1", type: "agent.reasoning", part: { type: "reasoning", text: "secret", redacted: true, stream_id: "rs" } }],
      "en",
      false,
    );
    expect(turns).toHaveLength(0);
  });
  it("marks a tool step done on a successful result and error on failure", () => {
    const call = (id: string, callId: string): RawEvent => ({
      id,
      type: "agent.tool_use",
      part: { type: "tool_call", call_id: callId, tool_name: "web_search", args: { query: "cats" } },
    });
    const result = (id: string, callId: string, status: string): RawEvent => ({
      id,
      type: "agent.tool_result",
      part: { type: "tool_result", call_id: callId, tool_name: "web_search", status, result: "ok" },
    });
    const turns = buildTranscript([call("c1", "k1"), result("r1", "k1", "ok"), call("c2", "k2"), result("r2", "k2", "error")], "en", false);
    const t = turns[0] as AgentTurn;
    expect(t.steps).toHaveLength(2);
    expect(t.steps[0].status).toBe("done");
    expect(t.steps[1].status).toBe("error");
  });
  it("dedupes repeated tool calls with the same call_id", () => {
    const call = (id: string): RawEvent => ({
      id,
      type: "agent.tool_use",
      part: { type: "tool_call", call_id: "k1", tool_name: "web_search", args: {} },
    });
    const turns = buildTranscript([call("c1"), call("c2")], "en", false);
    expect((turns[0] as AgentTurn).steps).toHaveLength(1);
  });
  it("creates a question card from ask_user", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "ask_user", args: { question: "Pick one", options: ["A", "B"], allow_free_text: true } },
        },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards).toHaveLength(1);
    expect(t.cards[0]).toMatchObject({ kind: "question", id: "k1", question: "Pick one", options: ["A", "B"], allowFreeText: true, answered: false });
  });
  it("caps ask_user options at 8", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "ask_user", args: { question: "Q", options: ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"] } },
        },
      ],
      "en",
      false,
    );
    const card = (turns[0] as AgentTurn).cards[0] as { options: string[] };
    expect(card.options).toHaveLength(8);
  });
  it("creates a task card from create_task", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "create_task", args: { title: "Call mom", due_at: "2026-12-12T09:00:00Z", kind: "reminder" } },
        },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards[0]).toMatchObject({ kind: "task", title: "Call mom", dueAt: "2026-12-12T09:00:00Z", taskKind: "reminder" });
  });
  it("creates a widget card from connect_app", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "connect_app", args: { app: "gmail", reason: "Read mail" } },
        },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards[0]).toEqual({ kind: "widget", id: "k1", name: "connect_app", data: { apps: [{ id: "gmail", name: "gmail" }], title: "Read mail" } });
  });
  it("builds a plan card from update_plan and preserves done steps across re-plans", () => {
    const plan = (id: string, callId: string, steps: unknown): RawEvent => ({
      id,
      type: "agent.tool_use",
      part: { type: "tool_call", call_id: callId, tool_name: "update_plan", args: { title: "Launch", steps } },
    });
    const turns = buildTranscript(
      [
        plan("c1", "k1", ["[x] Research", "Build"]),
        plan("c2", "k2", ["Research", "Build", "Ship"]),
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    const card = t.cards.find((c) => c.kind === "plan") as { steps: { title: string; status: string }[] };
    expect(card).toBeDefined();
    expect(card.steps).toEqual([
      { title: "Research", status: "done" },
      { title: "Build", status: "pending" },
      { title: "Ship", status: "pending" },
    ]);
  });
  it("plan updates: agent.plan events apply, running step derived, clean finish completes plan", () => {
    const ev = (id: string, steps: string[]): RawEvent => ({ id, type: "agent.plan", steps } as RawEvent);
    const live = buildTranscript([ev("p1", ["[x] Research", "Build", "Ship"])], "en", true);
    const liveCard = (live[0] as AgentTurn).cards.find((c) => c.kind === "plan") as { steps: { status: string }[] };
    expect(liveCard.steps.map((x) => x.status)).toEqual(["done", "in_progress", "pending"]);
    const done = buildTranscript([ev("p1", ["Research", "Build"]), ev("p2", ["[x] Research", "Build"]), { id: "i1", type: "session.status_idle" } as RawEvent], "en", false);
    const doneCard = (done[0] as AgentTurn).cards.find((c) => c.kind === "plan") as { steps: { status: string }[] };
    expect(doneCard.steps.map((x) => x.status)).toEqual(["done", "done"]);
    const failed = buildTranscript([ev("p1", ["[~] Research", "Build"]), { id: "e1", type: "session.error", message: "boom" } as RawEvent], "en", false);
    const failedCard = (failed[0] as AgentTurn).cards.find((c) => c.kind === "plan") as { steps: { status: string }[] };
    expect(failedCard.steps.map((x) => x.status)).toEqual(["failed", "pending"]);
    // Dec 19 screenshot: trailing markers, turn ends awaiting Authorize —
    // plan must not read Done and markers must leave the titles.
    const waiting = buildTranscript([ev("p1", ["Check project [x]", "Connect Vercel [~]", "Deploy [ ]"]), { id: "i1", type: "session.status_idle" } as RawEvent], "en", false);
    const waitingCard = (waiting[0] as AgentTurn).cards.find((c) => c.kind === "plan") as { steps: { title: string; status: string }[] };
    expect(waitingCard.steps.map((x) => [x.title, x.status])).toEqual([["Check project", "done"], ["Connect Vercel", "in_progress"], ["Deploy", "pending"]]);
  });
  it("turns raw choice JSON in agent text into a question card", () => {
    const turns = buildTranscript(
      [textEv("m1", 'Pick: {"kind":"choice","question":"Tea or coffee?","options":["Tea","Coffee"]}')],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.text).toBe("Pick:");
    expect(t.cards).toHaveLength(1);
    expect(t.cards[0]).toMatchObject({ kind: "question", question: "Tea or coffee?", options: ["Tea", "Coffee"] });
  });
  it("does not duplicate the same inline choice card on rebuild", () => {
    const turns = buildTranscript(
      [
        textEv("m1", '{"kind":"choice","question":"Q","options":["a"]}'),
        textEv("m2", '{"kind":"choice","question":"Q","options":["a"]}', "s2"),
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards.filter((c) => c.kind === "question")).toHaveLength(1);
  });
  it("marks question cards answered once the user replies", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "ask_user", args: { question: "Q", options: ["A"] } },
        },
        idleEv("i1"),
        userEv("u1", "A"),
      ],
      "en",
      false,
    );
    const agent = turns[0] as AgentTurn;
    expect((agent.cards[0] as { answered: boolean }).answered).toBe(true);
  });
  it("creates a routine task card from a saved-routine result string", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "create_routine", args: {} },
        },
        {
          id: "r1",
          type: "agent.tool_result",
          part: { type: "tool_result", call_id: "k1", tool_name: "create_routine", status: "ok", result: JSON.stringify({ saved: true, title: "Morning news", next_run_at: "2026-12-12T07:00:00Z" }) },
        },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards).toContainEqual({ kind: "task", id: "routine:k1", title: "Morning news", dueAt: "2026-12-12T07:00:00Z", taskKind: "routine", status: "scheduled" });
  });
  it("creates a media card from a megsy.media payload", () => {
    const payload = { type: "megsy.media", kind: "image", runId: "r1", token: "t", status: "done", urls: ["https://x/img.png"], model: "m", prompt: "cat" };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "generate_image", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "generate_image", status: "ok", result: JSON.stringify(payload) } },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards).toContainEqual({ kind: "media", id: "k1", media: payload });
  });
  it("creates a video card from a megsy.video_proposal payload", () => {
    const proposal = { type: "megsy.video_proposal", prompt: "a cat", aspect: "9:16", duration: 5 };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "generate_video", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "generate_video", status: "ok", result: JSON.stringify(proposal) } },
      ],
      "en",
      false,
    );
    expect((turns[0] as AgentTurn).cards).toContainEqual({ kind: "video", id: "k1", proposal });
  });
  it("creates a service-action card from a megsy.service payload", () => {
    const payload = { type: "megsy.service", service: "gmail", action: "fetch" };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "request_integration_action", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "request_integration_action", status: "ok", result: JSON.stringify(payload) } },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards[0]).toMatchObject({ kind: "service-action", id: "k1" });
    expect((t.cards[0] as { data: { status: string } }).data.status).toBe("done");
  });
  it("creates a widget card from a megsy.widget payload", () => {
    const payload = { type: "megsy.widget", widget: "weather", data: { temp: 24 } };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "megsy_card", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "megsy_card", status: "ok", result: JSON.stringify(payload) } },
      ],
      "en",
      false,
    );
    expect((turns[0] as AgentTurn).cards[0]).toEqual({ kind: "widget", id: "k1", name: "weather", data: { temp: 24 } });
  });
  it("creates a file card from a ceyo.file payload", () => {
    const payload = { type: "ceyo.file", id: "doc-1", name: "report.md", mime: "text/markdown", url: "https://x/r.md", size: 42 };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "save_file", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "save_file", status: "ok", result: JSON.stringify(payload) } },
      ],
      "en",
      false,
    );
    expect((turns[0] as AgentTurn).cards[0]).toEqual({ kind: "file", id: "doc-1", name: "report.md", mime: "text/markdown", url: "https://x/r.md", size: 42 });
  });
  it("creates an inline file card when an edit tool writes a small deliverable", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "write_file", args: { path: "/home/user/report.md", content: "# Hi" } },
        },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.cards).toContainEqual({ kind: "file", id: "file:/home/user/report.md", name: "report.md", content: "# Hi", size: 4 });
  });
  it("does not create an inline file card for node_modules paths", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "write_file", args: { path: "/home/user/node_modules/x.md", content: "hi" } },
        },
      ],
      "en",
      false,
    );
    expect((turns[0] as AgentTurn).cards).toHaveLength(0);
  });
  it("does not create an inline file card for non-deliverable extensions", () => {
    const turns = buildTranscript(
      [
        {
          id: "c1",
          type: "agent.tool_use",
          part: { type: "tool_call", call_id: "k1", tool_name: "write_file", args: { path: "/home/user/photo.png", content: "binary?" } },
        },
      ],
      "en",
      false,
    );
    expect((turns[0] as AgentTurn).cards).toHaveLength(0);
  });
  it("creates an agent-proposal card from a valid proposal payload", () => {
    const payload = {
      type: "megsy.agent_proposal",
      proposal: {
        name: "Researcher",
        description: "Finds facts on the web for you every day.",
        prompt: "You are a researcher that finds facts on the web.",
        color: "ocean",
      },
    };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "propose_agent", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "propose_agent", status: "ok", result: JSON.stringify(payload) } },
      ],
      "en",
      false,
    );
    const card = (turns[0] as AgentTurn).cards[0] as { kind: string; proposal: { name: string } };
    expect(card.kind).toBe("agent-proposal");
    expect(card.proposal.name).toBe("Researcher");
  });
  it("ignores an invalid agent-proposal payload", () => {
    const payload = { type: "megsy.agent_proposal", proposal: { name: "X" } };
    const turns = buildTranscript(
      [
        { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "propose_agent", args: {} } },
        { id: "r1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "propose_agent", status: "ok", result: JSON.stringify(payload) } },
      ],
      "en",
      false,
    );
    expect((turns[0] as AgentTurn).cards).toHaveLength(0);
  });
  it("marks the turn stopped on user interrupt", () => {
    const turns = buildTranscript([runEv("r1"), textEv("m1", "working"), { id: "x1", type: "user.interrupt" }], "en", false);
    const t = turns[0] as AgentTurn;
    expect(t.stopped).toBe(true);
    expect(t.running).toBe(false);
  });
  it("records the error and closes the turn on session.error", () => {
    const turns = buildTranscript(
      [runEv("r1"), textEv("m1", "working"), { id: "e1", type: "session.error", error: { message: "provider down" } }],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.error).toBe("provider down");
    expect(t.running).toBe(false);
  });
  it("uses a default error message when none is given", () => {
    const turns = buildTranscript([{ id: "e1", type: "session.error" }], "en", false);
    expect((turns[0] as AgentTurn).error).toBe("Something went wrong");
  });
  it("closes the turn on idle and starts a fresh one after", () => {
    const turns = buildTranscript(
      [textEv("m1", "first"), idleEv("i1"), textEv("m2", "second")],
      "en",
      false,
    );
    expect(turns).toHaveLength(2);
    expect((turns[0] as AgentTurn).text).toBe("first");
    expect((turns[1] as AgentTurn).text).toBe("second");
  });
  it("keeps a user message mid-run steering the same run", () => {
    const turns = buildTranscript(
      [textEv("m1", "working on it"), userEv("u1", "also check X"), textEv("m2", "checked X")],
      "en",
      false,
    );
    expect(turns).toHaveLength(3);
    expect(turns[1]).toMatchObject({ type: "user", text: "also check X" });
    expect((turns[2] as AgentTurn).text).toBe("checked X");
  });
  it("drops an empty agent turn when the user speaks first", () => {
    const turns = buildTranscript([runEv("r1"), userEv("u1", "hello")], "en", false);
    expect(turns).toHaveLength(1);
    expect(turns[0].type).toBe("user");
  });
  it("carries messageId and pinned from session.status_running", () => {
    const turns = buildTranscript(
      [{ id: "r1", type: "session.status_running", messageId: "msg-1", pinned: true }, textEv("m1", "hi")],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.messageId).toBe("msg-1");
    expect(t.pinned).toBe(true);
  });
  it("keeps user turn metadata (voice origin, recording id, pinned, at)", () => {
    const turns = buildTranscript(
      [userEv("u1", "voice note", { at: "2026-12-11T01:00:00Z", voiceOrigin: "recording", recordingId: "rec-1", pinned: true })],
      "en",
      false,
    );
    expect(turns[0]).toMatchObject({ at: "2026-12-11T01:00:00Z", voiceOrigin: "recording", recordingId: "rec-1", pinned: true });
  });
  it("handles agent.message parts of several kinds in one event", () => {
    const turns = buildTranscript(
      [
        {
          id: "m1",
          type: "agent.message",
          parts: [
            { type: "text", text: "Result: ", stream_id: "s1" },
            { type: "tool_call", call_id: "k1", tool_name: "web_search", args: { query: "x" } },
            { type: "tool_result", call_id: "k1", tool_name: "web_search", status: "ok", result: "done" },
            { type: "error", message: "boom" },
          ],
        },
      ],
      "en",
      false,
    );
    const t = turns[0] as AgentTurn;
    expect(t.text).toBe("Result:");
    expect(t.steps).toHaveLength(1);
    expect(t.steps[0].status).toBe("done");
    expect(t.error).toBe("boom");
  });
  it("ignores events of unknown types", () => {
    expect(buildTranscript([{ id: "z1", type: "something.else" }], "en", false)).toEqual([]);
  });
  it("ignores events without an id", () => {
    expect(buildTranscript([{ type: "user.message", content: [{ type: "text", text: "hi" }] } as RawEvent], "en", false)).toEqual([]);
  });
});

describe("agent.progress heartbeat", () => {
  it("shows elapsed time on the active long-tool step and clears on result/idle", () => {
    const events = [
      { id: "u1", type: "user.message", content: [{ type: "text", text: "make a video" }] },
      { id: "r1", type: "session.status_running" },
      { id: "c1", type: "agent.tool_use", part: { type: "tool_call", call_id: "k1", tool_name: "create_motion_video", args: {} } },
      { id: "p1", type: "agent.progress", part: { type: "tool_progress", call_id: "k1", tool_name: "create_motion_video", elapsed_ms: 125000 } },
    ] as unknown as RawEvent[];
    const turns = buildTranscript(events, "en", true);
    const agent = turns.find((t) => t.type === "agent") as AgentTurn;
    expect(agent.steps[0].label).toContain("Making the video");
    expect(agent.steps[0].detail).toBe("2m 5s");
    expect(agent.steps[0].status).toBe("active");
    const done = buildTranscript([...events,
      { id: "res1", type: "agent.tool_result", part: { type: "tool_result", call_id: "k1", tool_name: "create_motion_video", status: "ok", result: "{}" } },
      { id: "i1", type: "session.status_idle" },
    ] as unknown as RawEvent[], "en", false);
    const doneAgent = done.find((t) => t.type === "agent") as AgentTurn;
    expect(doneAgent.running).toBe(false);
    expect(doneAgent.steps[0].status).toBe("done");
  });
});
