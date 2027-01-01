import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACTION_NUDGE,
  CEREBRAS_CALL_MAX_MS,
  MODEL_FETCH_TIMEOUT_MS,
  STREAM_CONTENT_STALL_MS,
  STREAM_FIRST_CHUNK_MS,
  STREAM_STALL_MS,
  STREAM_STEP_MAX_MS,
  TOOL_TIMEOUT_DEFAULT_MS,
  newsSearch,
  rotateChain,
  toolTimeoutMs,
  withToolTimeout,
} from "./agentLoop.server";

describe("TOOL_TIMEOUT_DEFAULT_MS", () => {
  it("is 120 seconds", () => {
    expect(TOOL_TIMEOUT_DEFAULT_MS).toBe(120_000);
  });
});

describe("toolTimeoutMs", () => {
  it.each([
    ["web_search", 30_000],
    ["news_search", 30_000],
    ["read_url", 45_000],
    ["find_person", 30_000],
    ["read_vault", 30_000],
    ["grep_code", 30_000],
    ["code_outline", 30_000],
    ["find_integration_tools", 30_000],
    ["list_connected_accounts", 30_000],
    ["find_tools", 30_000],
    ["search_documents", 30_000],
    ["deep_research", 300_000],
    ["git", 200_000],
    ["run_code", 300_000],
    ["prepare_dev_env", 300_000],
    ["prepare_media", 180_000],
    ["prepare_video_stack", 300_000],
    ["create_voiceover", 300_000],
    ["create_video_montage", 300_000],
    ["create_motion_video", 300_000],
    ["create_full_video", 300_000],
    ["render_html_video", 300_000],
    ["generate_pdf", 300_000],
    ["analyze_media", 300_000],
    ["inspect_media", 300_000],
    ["transcribe_words", 300_000],
    ["make_promo_video", 300_000],
    ["delegate_to_bot", 1_200_000],
    ["start_long_task", 2_400_000],
  ])("%s -> %d ms", (name, expected) => {
    expect(toolTimeoutMs(name)).toBe(expected);
  });
  it.each(["unknown_tool", "", "web_search ", "WEB_SEARCH", "ask_user", "browser"])(
    "%j falls back to the default",
    (name) => {
      expect(toolTimeoutMs(name)).toBe(120_000);
    },
  );
});

describe("withToolTimeout", () => {
  it("resolves with the tool's result when it finishes in time", async () => {
    await expect(withToolTimeout("web_search", async () => "done")).resolves.toBe("done");
  });
  it("rejects with a recoverable message on timeout", async () => {
    const slow = new Promise<string>(() => {});
    await expect(withToolTimeout("web_search", () => slow, 5)).rejects.toThrow(
      "web_search took longer than 0.005s and was stopped. Do not retry the same call; continue with what you already have or try a different source.",
    );
  });
  it("uses the tool's own timeout when no override is given", async () => {
    const slow = new Promise<string>(() => {});
    await expect(withToolTimeout("web_search", () => slow, 1)).rejects.toThrow("took longer than 0.001s");
    await expect(withToolTimeout("unknown_tool", async () => "fast")).resolves.toBe("fast");
  });
  it("rejects with the tool's own error when it fails first", async () => {
    await expect(withToolTimeout("read_url", async () => { throw new Error("page exploded"); })).rejects.toThrow("page exploded");
  });
});

describe("rotateChain", () => {
  it.each([
    [[], 1, []],
    [["a"], 1, ["a"]],
    [["a", "b", "c"], 0, ["a", "b", "c"]],
    [["a", "b", "c"], 1, ["b", "c", "a"]],
    [["a", "b", "c"], 2, ["c", "a", "b"]],
    [["a", "b", "c"], 3, ["a", "b", "c"]],
    [["a", "b", "c"], 4, ["b", "c", "a"]],
    [["a", "b", "c"], 7, ["b", "c", "a"]],
    [["a", "b", "c"], -1, ["c", "a", "b"]],
  ])("%j shifted by %d -> %j", (models, shift, expected) => {
    expect(rotateChain(models, shift)).toEqual(expected);
  });
  it("does not mutate the input", () => {
    const models = ["a", "b", "c"];
    rotateChain(models, 1);
    expect(models).toEqual(["a", "b", "c"]);
  });
});

describe("stream constants", () => {
  it("uses a 15s first-chunk wait and a 30s stall wait", () => {
    expect(STREAM_FIRST_CHUNK_MS).toBe(15_000);
    expect(STREAM_STALL_MS).toBe(30_000);
  });
  it("caps one stream at 5 minutes and content stalls at 3 minutes", () => {
    expect(STREAM_STEP_MAX_MS).toBe(300_000);
    expect(STREAM_CONTENT_STALL_MS).toBe(180_000);
  });
  it("caps one model fetch at 60s and the whole call at 4 minutes", () => {
    expect(MODEL_FETCH_TIMEOUT_MS).toBe(60_000);
    expect(CEREBRAS_CALL_MAX_MS).toBe(240_000);
  });
});

describe("ACTION_NUDGE", () => {
  it("tells the model to act with tools instead of only talking", () => {
    expect(ACTION_NUDGE).toContain("You only replied with text, so nothing was actually done.");
    expect(ACTION_NUDGE).toContain("Do it now with your tools");
    expect(ACTION_NUDGE).toContain("repeat your answer as it was");
  });
});

describe("newsSearch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const rss = (items: Array<{ title: string; source?: string; pubDate?: string; link?: string }>) =>
    `<rss><channel>${items
      .map(
        (i) =>
          `<item><title><![CDATA[${i.title}]]></title><source>${i.source ?? "BBC"}</source><pubDate>${i.pubDate ?? "Fri, 11 Dec 2026 00:00:00 GMT"}</pubDate><link>${i.link ?? "https://example.com/a"}</link></item>`,
      )
      .join("")}</channel></rss>`;

  it("returns formatted headlines for a topic", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      urls.push(u);
      return new Response(rss([{ title: "Gold hits record" }, { title: "Markets rally", source: "Reuters", link: "https://example.com/b" }]), { status: 200 });
    }));
    const out = await newsSearch("gold", "en");
    expect(urls[0]).toContain("news.google.com/rss/search?q=gold%20when%3A7d");
    expect(urls[0]).toContain("hl=en&gl=US&ceid=US:en");
    expect(out).toContain("- [1] Gold hits record (BBC)");
    expect(out).toContain("Date: 2026-12-11");
    expect(out).toContain("URL: https://example.com/a");
    expect(out).toContain("- [2] Markets rally (Reuters)");
    expect(out).toContain("URL: https://example.com/b");
    expect(out).toContain("Cite your sources in the reply");
    expect(out).toContain("[source title](URL)");
  });
  it("uses the EG region for Arabic", async () => {
    let url = "";
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      url = u;
      return new Response(rss([]), { status: 200 });
    }));
    await newsSearch("ذهب", "ar");
    expect(url).toContain("hl=ar&gl=EG&ceid=EG:ar");
  });
  it("fetches top stories when the topic is empty", async () => {
    let url = "";
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      url = u;
      return new Response(rss([{ title: "Top story" }]), { status: 200 });
    }));
    const out = await newsSearch("   ");
    expect(url).toContain("news.google.com/rss?hl=en");
    expect(out).toContain("Top story");
  });
  it("falls back to English for an invalid language", async () => {
    let url = "";
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      url = u;
      return new Response(rss([]), { status: 200 });
    }));
    await newsSearch("gold", "english");
    expect(url).toContain("hl=en&gl=US");
    await newsSearch("gold", "e");
    expect(url).toContain("hl=en&gl=US");
  });
  it("returns the fallback message when there are no items", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<rss></rss>", { status: 200 })));
    expect(await newsSearch("gold")).toBe("No fresh news found. Try web_search.");
  });
  it("returns the fallback message when the fetch fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("network down"); }));
    expect(await newsSearch("gold")).toBe("No fresh news found. Try web_search.");
  });
  it("caps the result at 12 items", async () => {
    const items = Array.from({ length: 20 }, (_, i) => ({ title: `Story ${i}`, link: `https://example.com/story-${i}` }));
    vi.stubGlobal("fetch", vi.fn(async () => new Response(rss(items), { status: 200 })));
    const out = await newsSearch("gold");
    expect(out.split("\n").filter((l) => l.startsWith("- "))).toHaveLength(12);
    expect(out).not.toContain("Story 12");
  });
  it("cleans Arabic filler and infers ar even when lang says en", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      urls.push(u);
      return new Response(rss([{ title: "خبر اليوم", pubDate: new Date().toUTCString() }]), { status: 200 });
    }));
    const out = await newsSearch("أحدث أخبار الذكاء الاصطناعي اليوم", "en");
    expect(urls[0]).toContain(`q=${encodeURIComponent("الذكاء الاصطناعي when:7d")}`);
    expect(urls[0]).toContain("hl=ar&gl=EG&ceid=EG:ar");
    expect(out).toContain("خبر اليوم");
  });
  it("retries with a wider window when the first set has no fresh story", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (u: string) => {
      urls.push(u);
      const stale = urls.length === 1;
      return new Response(rss([{
        title: stale ? "Microsoft AI announcement" : "Fresh AI headline",
        link: stale ? "https://example.com/old" : "https://example.com/fresh",
        pubDate: stale ? "Mon, 01 May 2023 00:00:00 GMT" : new Date().toUTCString(),
      }]), { status: 200 });
    }));
    const out = await newsSearch("AI");
    expect(urls).toHaveLength(2);
    expect(urls[0]).toContain(encodeURIComponent("AI when:7d"));
    expect(urls[1]).toContain(encodeURIComponent("AI when:30d"));
    expect(out).toContain("Fresh AI headline");
    expect(out).not.toContain("Microsoft AI announcement");
  });
  it("warns plainly and labels OLD when nothing fresh exists", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(rss([{
      title: "Old story", link: "https://example.com/old", pubDate: "Mon, 01 May 2023 00:00:00 GMT",
    }]), { status: 200 })));
    const out = await newsSearch("AI");
    expect(out).toContain("No fresh news from the last 14 days was found");
    expect(out).toContain("Date: 2023-05-01 (OLD");
  });
  it("strips HTML tags from titles", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(rss([{ title: "<b>Bold</b> headline" }]), { status: 200 })));
    const out = await newsSearch("gold");
    expect(out).toContain("Bold headline");
    expect(out).not.toContain("<b>");
  });
});
