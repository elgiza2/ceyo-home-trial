import { afterEach, describe, expect, it, vi } from "vitest";
import { runAgentLoop, sleep } from "./agentLoop.server";
import { formatSearchResults } from "./searchSources";
function reply(delta: object) { return new Response(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\ndata: [DONE]\n\n`); }
describe("steerable execution", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it.each(["login", "show_user"])("pauses after %s without text or executing the next tool", async (action) => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const handoff = JSON.stringify({ type: "ceyo.widget", widget: "browser_handoff", handoff: "ceyo.browser_login" });
    const browserRun = vi.fn(async () => handoff);
    const nextRun = vi.fn(async () => "must not execute");
    const fetcher = vi.fn().mockResolvedValue(reply({ tool_calls: [
      { index: 0, id: "login", function: { name: "browser", arguments: JSON.stringify({ action }) } },
      { index: 1, id: "next", function: { name: "next_tool", arguments: "{}" } },
    ] }));
    vi.stubGlobal("fetch", fetcher);
    const events: Record<string, unknown>[] = [];
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Open sign-in" }], (event) => events.push(event), new AbortController().signal, async () => [], {
      maxSteps: 1,
      extras: [
        { name: "browser", def: { type: "function", function: { name: "browser", parameters: { type: "object", properties: {} } } }, run: browserRun },
        { name: "next_tool", def: { type: "function", function: { name: "next_tool", parameters: { type: "object", properties: {} } } }, run: nextRun },
      ],
    });
    expect(result).toBe("");
    expect(browserRun).toHaveBeenCalledWith({ action }, expect.any(AbortSignal));
    expect(nextRun).not.toHaveBeenCalled();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(events.some((event) => event.type === "agent.tool_result" && (event.part as Record<string, unknown>)?.result === handoff)).toBe(true);
  });
  it("does not mark step exhaustion as completion", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => reply({ content: "Starting", tool_calls: [{ index: 0, id: "c", function: { name: "test_tool", arguments: "{}" } }] })));
    // Real tool work succeeded, then the step budget ran out: the reply is
    // an honest ledger partial (what ran + limit reached + say continue),
    // never a clean "done" and never a false "nothing was completed".
    const result = await runAgentLoop("Partner", [], () => {}, new AbortController().signal, async () => [], { maxSteps: 2, extras: [{ name: "test_tool", def: { type: "function", function: { name: "test_tool", parameters: { type: "object", properties: {} } } }, run: async () => "done" }] });
    expect(result).toContain("What actually got done");
    expect(result).toContain("time/attempt limit");
    expect(result).not.toContain("Nothing was completed");
  });
  it("keeps the throw when steps exhaust with no evidence at all", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply({ content: "Starting", tool_calls: [{ index: 0, id: "c", function: { name: "test_tool", arguments: "{}" } }] })));
    await expect(runAgentLoop("Partner", [], () => {}, new AbortController().signal, async () => [], { maxSteps: 1, extras: [{ name: "test_tool", def: { type: "function", function: { name: "test_tool", parameters: { type: "object", properties: {} } } }, run: async () => { throw new Error("boom"); } }] })).rejects.toThrow("Nothing was completed or recorded as done");
  });
  it("rejects an empty final response even after successful tools", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const fetcher = vi.fn().mockImplementation(async () => reply({}));
    vi.stubGlobal("fetch", fetcher);
    await expect(runAgentLoop("Partner", [], () => {}, new AbortController().signal)).rejects.toThrow("did not complete");
    // Empty 200 = provider failure (live Dec 15): the step retries excluding
    // that provider (up to 3 distinct providers), tool-free, then rejects.
    expect(fetcher).toHaveBeenCalledTimes(4);
    expect(JSON.parse(fetcher.mock.calls[1][1].body).tools).toBeUndefined();
  });
  it("recovers when the provider rejects the tool schema (400) by degrading tools", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    // Keyless lanes are opt-in (privacy gate); this test exercises shape
    // rotation across cerebras + the three keyless groups.
    vi.stubEnv("CEYO_ENABLE_KEYLESS", "1");
    // Shape rejections rotate through every candidate first (cerebras +
    // the three keyless lanes); only when all of them reject does the loop
    // degrade full -> core -> none, rotating again at each level.
    const fetcher = vi.fn();
    for (let i = 0; i < 8; i++) fetcher.mockResolvedValueOnce(new Response(JSON.stringify({ error: "invalid tool schema" }), { status: 400 }));
    fetcher.mockResolvedValueOnce(reply({ content: "Still here." }));
    vi.stubGlobal("fetch", fetcher);
    await expect(runAgentLoop("Partner", [{ role: "user", content: "hi" }], () => {}, new AbortController().signal, async () => [], {
      extras: [{ name: "show_card", def: { type: "function", function: { name: "show_card", parameters: { type: "object", properties: {} } } }, run: async () => "ok" }],
    })).resolves.toBe("Still here.");
    const bodies = fetcher.mock.calls.map((c: any) => JSON.parse(c[1].body));
    expect(bodies[0].tools.length).toBeGreaterThan(4);
    expect(bodies[3].tools.length).toBe(bodies[0].tools.length);
    expect(bodies[4].tools.length).toBe(4);
    expect(bodies[8].tools).toBeUndefined();
  });
  it("recovers when the retry of an empty final step answers", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const fetcher = vi.fn().mockResolvedValueOnce(reply({})).mockResolvedValueOnce(reply({ content: "Here is the answer." }));
    vi.stubGlobal("fetch", fetcher);
    await expect(runAgentLoop("Partner", [{ role: "user", content: "hi" }], () => {}, new AbortController().signal)).resolves.toBe("Here is the answer.");
  });
  it("does not execute a stale command when the user asks to stop", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const run = vi.fn(async () => "created");
    const fetcher = vi.fn().mockResolvedValueOnce(reply({ tool_calls: [{ index: 0, id: "call-1", function: { name: "create_bot", arguments: "{}" } }] })).mockResolvedValueOnce(reply({ content: "Stopped." }));
    vi.stubGlobal("fetch", fetcher);
    const poll = vi.fn().mockResolvedValueOnce(["Stop, don't create anything"]).mockResolvedValue([]);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Create a bot" }], () => {}, new AbortController().signal, poll, { extras: [{ name: "create_bot", def: { type: "function", function: { name: "create_bot", parameters: { type: "object", properties: {} } } }, run }] });
    expect(run).not.toHaveBeenCalled();
    expect(result).toBe("Stopped.");
    const request = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(request.messages.filter((m: any) => m.content === "Stop, don't create anything")).toHaveLength(1);
  });
  it("refreshes Arabic reply context when the user changes language mid-run", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const fetcher = vi.fn().mockResolvedValueOnce(reply({ content: "Hello." })).mockResolvedValueOnce(reply({ content: "أهلاً يا صاحبي" }));
    vi.stubGlobal("fetch", fetcher);
    const poll = vi.fn().mockResolvedValueOnce(["كلمني بالمصري يا صاحبي"]).mockResolvedValue([]);
    await runAgentLoop("Reply in English", [{ role: "user", content: "Hello" }], () => {}, new AbortController().signal, poll);
    const request = JSON.parse(fetcher.mock.calls[1][1].body);
    // Internally the fixed prefix is pinned and the reply-language suffix is
    // rewritten per step; on the wire normalizeProviderBody merges all
    // system messages into ONE leading system message (providers 400 on a
    // system message anywhere else), fixed prefix first.
    expect(request.messages.filter((m: any) => m.role === "system")).toHaveLength(1);
    expect(request.messages[0].content.startsWith("Reply in English")).toBe(true);
    expect(request.messages[0].content).toContain("MUST be Arabic, not English");
    expect(request.messages[0].content).toContain("كلمني بالمصري يا صاحبي");
  });
});
describe("ask/plan/give-up gates (items 1, 2, 6)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const toolDef = (name: string) => ({ type: "function", function: { name, parameters: { type: "object", properties: {} } } });
  const call = (id: string, name: string, args: object) => reply({ tool_calls: [{ index: 0, id, function: { name, arguments: JSON.stringify(args) } }] });

  it("rejects a technical ask_user once without showing a card, then continues", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const askRun = vi.fn(async () => "Question shown.");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(call("a1", "ask_user", { question: "Please provide the chat_id so I can call getUpdates.", options: ["x"] }))
      .mockResolvedValueOnce(reply({ content: "Found it myself and finished." }));
    vi.stubGlobal("fetch", fetcher);
    const events: Record<string, unknown>[] = [];
    const result = await runAgentLoop("Partner", [{ role: "user", content: "the telegram thing" }], (e) => events.push(e), new AbortController().signal, async () => [], {
      extras: [{ name: "ask_user", def: toolDef("ask_user"), run: askRun }],
    });
    expect(askRun).not.toHaveBeenCalled();
    expect(events.some((e) => (e.part as any)?.tool_name === "ask_user")).toBe(false);
    expect(result).toContain("Found it myself");
    const second = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(second.messages.some((m: any) => typeof m.content === "string" && m.content.includes("Not asked: that is a technical detail"))).toBe(true);
  });

  it("forces update_plan before other tools on big work (step 0)", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const searchRun = vi.fn(async () => "results");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(call("s1", "web_search", { query: "shops" }))
      .mockResolvedValueOnce(call("p1", "update_plan", { steps: ["Design", "Pages", "Publish"] }))
      .mockResolvedValueOnce(call("s2", "web_search", { query: "shops" }))
      .mockResolvedValueOnce(call("p2", "update_plan", { steps: ["[x] Design", "[x] Pages", "[x] Publish"] }))
      .mockResolvedValueOnce(call("c1", "run_code", { code: "npm run build", language: "bash" }))
      .mockResolvedValueOnce(reply({ content: "Site is ready." }))
      .mockResolvedValueOnce(reply({ content: "Site is ready." }));
    vi.stubGlobal("fetch", fetcher);
    const events: Record<string, unknown>[] = [];
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Build a website for my shop" }], (e) => events.push(e), new AbortController().signal, async () => [], {
      extras: [{ name: "web_search", def: toolDef("web_search"), run: searchRun }, { name: "run_code", def: toolDef("run_code"), run: async () => "build ok" }],
    });
    expect(searchRun).toHaveBeenCalledTimes(1);
    expect(events.some((e) => e.type === "agent.plan")).toBe(true);
    expect(result).toContain("Site is ready");
    const second = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(second.messages.some((m: any) => typeof m.content === "string" && m.content.includes("starts with a short plan"))).toBe(true);
  });

  it("sends a give-up final back for a second route after a tool failure", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const readRun = vi.fn(async () => "Price: 10");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(call("b1", "browser", { action: "read", url: "https://example.com" }))
      .mockResolvedValueOnce(reply({ content: "I couldn't complete that, please try again later." }))
      .mockResolvedValueOnce(call("r1", "read_url", { url: "https://example.com" }))
      .mockResolvedValueOnce(reply({ content: "The price is 10." }))
      .mockResolvedValueOnce(reply({ content: "The price is 10." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Check the price" }], () => {}, new AbortController().signal, async () => [], {
      extras: [
        { name: "browser", def: toolDef("browser"), run: async () => { throw new Error("browser down"); } },
        { name: "read_url", def: toolDef("read_url"), run: readRun },
      ],
    });
    expect(readRun).toHaveBeenCalledTimes(1);
    expect(result).toContain("price is 10");
    const third = JSON.parse(fetcher.mock.calls[2][1].body);
    expect(third.messages.some((m: any) => typeof m.content === "string" && m.content.includes("only tried 1 route"))).toBe(true);
    // The browser failure itself carried the mapped alternative route.
    expect(third.messages.some((m: any) => typeof m.content === "string" && m.content.includes("Alternative route"))).toBe(true);
  });

  it("refuses an exact repeat after repeated failures, with an alternative", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const flaky = vi.fn(async () => { throw new Error("nope"); });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(call("f1", "flaky_tool", { x: 1 }))
      .mockResolvedValueOnce(call("f2", "flaky_tool", { x: 1 }))
      .mockResolvedValueOnce(call("f3", "flaky_tool", { x: 1 }))
      .mockResolvedValueOnce(call("f4", "flaky_tool", { x: 1 }))
      .mockResolvedValueOnce(reply({ content: "Here is what I found another way." }))
      .mockResolvedValueOnce(reply({ content: "Here is what I found another way." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Check the thing" }], () => {}, new AbortController().signal, async () => [], {
      extras: [{ name: "flaky_tool", def: toolDef("flaky_tool"), run: flaky }],
    });
    expect(flaky).toHaveBeenCalledTimes(3);
    expect(result).toContain("another way");
    const fifth = JSON.parse(fetcher.mock.calls[4][1].body);
    expect(fifth.messages.some((m: any) => typeof m.content === "string" && m.content.includes("already failed 3 times"))).toBe(true);
  });

  it("steer injection tells the model to update the plan, user words last", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ content: "Working on it." }))
      .mockResolvedValueOnce(reply({ content: "Adjusted." }));
    vi.stubGlobal("fetch", fetcher);
    const poll = vi.fn().mockResolvedValueOnce(["Make it blue instead"]).mockResolvedValue([]);
    await runAgentLoop("Partner", [{ role: "user", content: "Hello" }], () => {}, new AbortController().signal, poll);
    const second = JSON.parse(fetcher.mock.calls[1][1].body);
    const userTexts = second.messages.filter((m: any) => m.role === "user").map((m: any) => m.content);
    expect(userTexts.some((t: string) => t.includes("update_plan now"))).toBe(true);
    expect(userTexts[userTexts.length - 1]).toBe("Make it blue instead");
  });
});

describe("parallel tool segments", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("runs a read-only segment of a mixed batch concurrently, in order around writes", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const order: string[] = [];
    const toolDef = (name: string) => ({ type: "function", function: { name, parameters: { type: "object", properties: {} } } });
    const searchRun = vi.fn(async (args: any) => {
      order.push(`start:${args.query}`);
      await new Promise((r) => setTimeout(r, 25));
      order.push(`end:${args.query}`);
      return `results for ${args.query}`;
    });
    const codeRun = vi.fn(async () => { order.push("start:code"); return "computed"; });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ tool_calls: [
        { index: 0, id: "s1", function: { name: "web_search", arguments: JSON.stringify({ query: "a" }) } },
        { index: 1, id: "s2", function: { name: "web_search", arguments: JSON.stringify({ query: "b" }) } },
        { index: 2, id: "c1", function: { name: "run_code", arguments: JSON.stringify({ code: "print(1)" }) } },
      ] }))
      .mockResolvedValueOnce(reply({ content: "Done with both searches and the code." }))
      .mockResolvedValueOnce(reply({ content: "Done with both searches and the code." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Compare a and b then compute" }], () => {}, new AbortController().signal, async () => [], {
      extras: [
        { name: "web_search", def: toolDef("web_search"), run: searchRun },
        { name: "run_code", def: toolDef("run_code"), run: codeRun },
      ],
    });
    expect(result).toContain("Done with both searches");
    // Both searches started before either finished (concurrent segment)…
    expect(order.indexOf("start:b")).toBeLessThan(order.indexOf("end:a"));
    // …and the write after the segment still ran after both reads.
    expect(order.indexOf("start:code")).toBeGreaterThan(order.indexOf("end:b"));
  });
});

describe("truncated parallel calls and abortable retry sleep", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("never prefetches a truncated read-only call before its refusal gate", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const toolDef = (name: string) => ({ type: "function", function: { name, parameters: { type: "object", properties: {} } } });
    const searchRun = vi.fn(async (args: any) => `results for ${args.query}`);
    const truncatedReply = new Response(`data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [
      { index: 0, id: "s1", function: { name: "web_search", arguments: JSON.stringify({ query: "a" }) } },
      { index: 1, id: "s2", function: { name: "web_search", arguments: "{\"query\":\"b" } },
    ] }, finish_reason: "length" }] })}\n\ndata: [DONE]\n\n`);
    const fetcher = vi.fn()
      .mockResolvedValueOnce(truncatedReply)
      .mockResolvedValueOnce(reply({ content: "Done with the one complete search." }))
      .mockResolvedValueOnce(reply({ content: "Done with the one complete search." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Compare a and b" }], () => {}, new AbortController().signal, async () => [], {
      extras: [{ name: "web_search", def: toolDef("web_search"), run: searchRun }],
    });
    expect(result).toContain("one complete search");
    // The truncated second call must be refused, not prefetched with {}.
    expect(searchRun).toHaveBeenCalledTimes(1);
    expect(searchRun).toHaveBeenCalledWith({ query: "a" }, expect.any(AbortSignal));
  });

  it("retry sleep rejects at once on an already-aborted signal", async () => {
    const ctl = new AbortController();
    ctl.abort();
    await expect(sleep(60_000, ctl.signal)).rejects.toBeDefined();
  });
});

describe("deterministic source citations", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const toolDef = (name: string) => ({ type: "function", function: { name, parameters: { type: "object", properties: {} } } });
  const searchResult = formatSearchResults([
    { title: "New AI model released", url: "https://example.com/ai-model", snippet: "Released today." },
    { title: "Chip maker statement", url: "https://example.org/chips", snippet: "Supply grows." },
  ]);

  it("appends and streams a sources list when the model cites nothing (live AI-news failure)", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    // Server-direct search runs the extra before the model; draft+verify omit links.
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ content: "في نموذج ذكاء اصطناعي جديد نزل النهاردة." }))
      .mockResolvedValueOnce(reply({ content: "في نموذج ذكاء اصطناعي جديد نزل النهاردة." }));
    vi.stubGlobal("fetch", fetcher);
    const events: Record<string, unknown>[] = [];
    const result = await runAgentLoop("Partner", [{ role: "user", content: "إيه أخبار الذكاء الاصطناعي النهاردة؟" }], (e) => events.push(e), new AbortController().signal, async () => [], {
      extras: [{ name: "news_search", def: toolDef("news_search"), run: async () => searchResult }],
    });
    // Saved/returned text carries the sources…
    expect(result).toContain("المصادر:");
    expect(result).toContain("- [New AI model released](https://example.com/ai-model)");
    expect(result).toContain("- [Chip maker statement](https://example.org/chips)");
    // …and so does the live transcript the user is watching.
    const streamed = events
      .filter((e) => e.type === "agent.message")
      .map((e) => ((e.parts as { text?: string }[]) ?? []).map((p) => p.text ?? "").join(""))
      .join("");
    expect(streamed).toContain("المصادر:");
    expect(streamed).toContain("[New AI model released](https://example.com/ai-model)");
    // The verification step was told to keep/add citations.
    const verifyBody = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(verifyBody.messages.some((m: any) => typeof m.content === "string" && m.content.includes("never drop citations"))).toBe(true);
  });

  it("does not duplicate sources when the model already cited one", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const cited = "A new AI model was released today, per [New AI model released](https://example.com/ai-model).";
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ content: cited }))
      .mockResolvedValueOnce(reply({ content: cited }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "What is the latest AI news today?" }], () => {}, new AbortController().signal, async () => [], {
      extras: [{ name: "web_search", def: toolDef("web_search"), run: async () => searchResult }],
    });
    expect(result).toBe(cited);
  });

  it("adds the citation reminder to catalogue JSON tool results for the model", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ tool_calls: [{ index: 0, id: "h1", function: { name: "hacker_news", arguments: JSON.stringify({ query: "AI" }) } }] }))
      .mockResolvedValueOnce(reply({ content: "A new AI tool is trending." }))
      .mockResolvedValueOnce(reply({ content: "A new AI tool is trending." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "What AI tools are trending?" }], () => {}, new AbortController().signal, async () => [], {
      extras: [{ name: "hacker_news", def: toolDef("hacker_news"), run: async () => JSON.stringify([{ title: "Show HN: AI tool", url: "https://example.com/tool" }]) }],
    });
    const secondBody = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(secondBody.messages.some((m: any) => m.role === "tool" && typeof m.content === "string" && m.content.includes("Cite your sources in the reply"))).toBe(true);
    expect(result).toContain("Sources:\n- [Show HN: AI tool](https://example.com/tool)");
  });
});

describe("structured refusal failover + last-step handoff narrowing", () => {
  const toolDef = (name: string) => ({ type: "function", function: { name, parameters: { type: "object", properties: {} } } });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("fails over to another provider on delta.refusal instead of dying", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ refusal: "I can't help with that." }))
      .mockResolvedValue(reply({ content: "Recovered answer." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Hello there" }], () => {}, new AbortController().signal, async () => [], {});
    expect(result).toContain("Recovered answer.");
    expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(2);
  });
  it("refuses a non-handoff tool invented on the last step", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const run = vi.fn(async () => "must not execute");
    const fetcher = vi.fn().mockResolvedValue(reply({ content: "Working", tool_calls: [{ index: 0, id: "c", function: { name: "send_email", arguments: "{}" } }] }));
    vi.stubGlobal("fetch", fetcher);
    await expect(runAgentLoop("Partner", [{ role: "user", content: "Send it" }], () => {}, new AbortController().signal, async () => [], {
      maxSteps: 1, extras: [{ name: "send_email", def: toolDef("send_email"), run }],
    })).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
  it("refuses browser non-handoff actions on the last step", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const run = vi.fn(async () => "clicked");
    const fetcher = vi.fn().mockResolvedValue(reply({ content: "Working", tool_calls: [{ index: 0, id: "c", function: { name: "browser", arguments: JSON.stringify({ action: "click", selector: "#pay" }) } }] }));
    vi.stubGlobal("fetch", fetcher);
    await expect(runAgentLoop("Partner", [{ role: "user", content: "Click pay" }], () => {}, new AbortController().signal, async () => [], {
      maxSteps: 1, extras: [{ name: "browser", def: toolDef("browser"), run }],
    })).rejects.toThrow();
    expect(run).not.toHaveBeenCalled();
  });
});

describe("effectsGuard (legacy, no ledger)", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  it("refuses effectful tools unrecorded, read-only flow still finishes", async () => {
    vi.stubEnv("CEREBRAS_API_KEY", "test-only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    const run = vi.fn(async () => "sent");
    const fetcher = vi.fn()
      .mockResolvedValueOnce(reply({ tool_calls: [{ index: 0, id: "c", function: { name: "send_email", arguments: "{}" } }] }))
      .mockImplementation(async () => reply({ content: "I could not send it here; it still needs you." }));
    vi.stubGlobal("fetch", fetcher);
    const result = await runAgentLoop("Partner", [{ role: "user", content: "Send the email" }], () => {}, new AbortController().signal, async () => [], {
      extras: [{ name: "send_email", def: { type: "function", function: { name: "send_email", parameters: { type: "object", properties: {} } } }, run }],
      effectsGuard: {
        check: async () => null,
        start: async () => { throw new Error("no ledger"); },
        done: async () => { throw new Error("no ledger"); },
        refusal: (name) => `Not executed: ${name} has no effect ledger here.`,
      },
    });
    expect(run).not.toHaveBeenCalled();
    expect(result).toContain("still needs you");
    const secondBody = JSON.parse(fetcher.mock.calls[1][1].body);
    expect(secondBody.messages.some((m: any) => m.role === "tool" && String(m.content).includes("Not executed: send_email"))).toBe(true);
  });
});
