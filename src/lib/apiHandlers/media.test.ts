// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  transcribe: vi.fn(),
  webSearch: vi.fn(),
  readUrls: vi.fn(),
}));
vi.mock("../api/apiGuard", () => ({
  guardApiRequest: (...args: unknown[]) => mocks.guard(...args),
  guardResponse: (result: { status: number; error?: string }, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify({ error: result.error ?? "Unauthorized" }), { status: result.status, headers }),
}));
vi.mock("../api/authenticateRequest", () => ({
  apiHeaders: () => ({ "Content-Type": "application/json" }),
}));
vi.mock("../audio/transcribeCore", () => ({
  transcribeAudio: (...args: unknown[]) => mocks.transcribe(...args),
}));
vi.mock("../search/webSearchCore.server", () => ({
  webSearch: (...args: unknown[]) => mocks.webSearch(...args),
}));
vi.mock("../search/readUrlCore", () => ({
  readUrls: (...args: unknown[]) => mocks.readUrls(...args),
}));

vi.mock("@/lib/ceyo/usage.server", () => ({ chargeUsage: vi.fn().mockResolvedValue(undefined), recordDailyTokens: vi.fn().mockResolvedValue(undefined) }));
import transcribeHandler from "./transcribe";
import webSearchHandler from "./web-search";
import readUrlHandler from "./read-url";

const post = (url: string, body?: unknown) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

// The transcribe endpoint reads multipart form data, not JSON.
const audioPost = (url: string, withFile = true, language?: string) => {
  const form = new FormData();
  if (withFile) form.append("file", new File(["audio-bytes"], "note.webm", { type: "audio/webm" }));
  if (language) form.append("language", language);
  return new Request(url, { method: "POST", body: form });
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.guard.mockResolvedValue({ ok: true, status: 200, userId: "u1" });
  mocks.transcribe.mockResolvedValue({ status: 200, body: { text: "hello" } });
  mocks.webSearch.mockResolvedValue({ results: [{ title: "Gold", url: "https://example.com/gold" }] });
  mocks.readUrls.mockResolvedValue([{ url: "https://example.com/article", title: "T", text: "body" }]);
});

describe("transcribe handler", () => {
  it("answers OPTIONS and rejects non-POST", async () => {
    expect((await transcribeHandler(new Request("https://web.ceyo.si/api/transcribe", { method: "OPTIONS" }))).status).toBe(200);
    expect((await transcribeHandler(new Request("https://web.ceyo.si/api/transcribe", { method: "GET" }))).status).toBe(405);
  });

  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    const res = await transcribeHandler(audioPost("https://web.ceyo.si/api/transcribe"));
    expect(res.status).toBe(401);
    expect(mocks.transcribe).not.toHaveBeenCalled();
  });

  it("rejects a request with no audio file", async () => {
    const res = await transcribeHandler(audioPost("https://web.ceyo.si/api/transcribe", false));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ text: "", error: "No audio uploaded" });
    expect(mocks.transcribe).not.toHaveBeenCalled();
  });

  it("returns 500 for a non-form body", async () => {
    // req.formData() throws on a JSON body, which the handler maps to 500.
    const res = await transcribeHandler(post("https://web.ceyo.si/api/transcribe", { audio: "data:" }));
    expect(res.status).toBe(500);
    expect((await res.json()).text).toBe("");
  });

  it("passes the uploaded file to the core and returns its result", async () => {
    const res = await transcribeHandler(audioPost("https://web.ceyo.si/api/transcribe", true, "en"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: "hello" });
    expect(mocks.transcribe).toHaveBeenCalledWith(expect.any(Blob), { language: "en", filename: "note.webm" });
  });

  it("passes no language when none is given", async () => {
    await transcribeHandler(audioPost("https://web.ceyo.si/api/transcribe"));
    expect(mocks.transcribe).toHaveBeenCalledWith(expect.any(Blob), { language: undefined, filename: "note.webm" });
  });

  it("returns the core failure status", async () => {
    mocks.transcribe.mockResolvedValueOnce({ status: 413, body: { text: "", error: "Audio too large" } });
    const res = await transcribeHandler(audioPost("https://web.ceyo.si/api/transcribe"));
    expect(res.status).toBe(413);
    expect(await res.json()).toEqual({ text: "", error: "Audio too large" });
  });

  it("returns 500 when the core throws", async () => {
    mocks.transcribe.mockRejectedValueOnce(new Error("core blew up"));
    const res = await transcribeHandler(audioPost("https://web.ceyo.si/api/transcribe"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ text: "", error: "core blew up" });
  });
});

describe("web-search handler", () => {
  it("answers OPTIONS and rejects non-POST", async () => {
    expect((await webSearchHandler(new Request("https://web.ceyo.si/api/web-search", { method: "OPTIONS" }))).status).toBe(200);
    expect((await webSearchHandler(new Request("https://web.ceyo.si/api/web-search", { method: "GET" }))).status).toBe(405);
  });

  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await webSearchHandler(post("https://web.ceyo.si/api/web-search", { query: "x" }))).status).toBe(401);
    expect(mocks.webSearch).not.toHaveBeenCalled();
  });

  it("passes query, count and offset to the core and returns its data", async () => {
    const res = await webSearchHandler(post("https://web.ceyo.si/api/web-search", { query: "gold price", count: 5 }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ results: [{ title: "Gold", url: "https://example.com/gold" }] });
    expect(mocks.webSearch).toHaveBeenCalledWith("gold price", 5, 0);
  });

  it("defaults count to 8 and offset to 0", async () => {
    await webSearchHandler(post("https://web.ceyo.si/api/web-search", { query: "x" }));
    expect(mocks.webSearch).toHaveBeenCalledWith("x", 8, 0);
  });

  it("returns 502 with empty results when the core throws", async () => {
    mocks.webSearch.mockRejectedValueOnce(new Error("search down"));
    const res = await webSearchHandler(post("https://web.ceyo.si/api/web-search", { query: "x" }));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ results: [], error: "search down" });
  });
});

describe("read-url handler", () => {
  it("answers OPTIONS and rejects non-POST", async () => {
    expect((await readUrlHandler(new Request("https://web.ceyo.si/api/read-url", { method: "OPTIONS" }))).status).toBe(200);
    expect((await readUrlHandler(new Request("https://web.ceyo.si/api/read-url", { method: "GET" }))).status).toBe(405);
  });

  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await readUrlHandler(post("https://web.ceyo.si/api/read-url", { urls: ["https://example.com"] }))).status).toBe(401);
    expect(mocks.readUrls).not.toHaveBeenCalled();
  });

  it("passes the urls and max chars to the core and wraps the pages", async () => {
    const res = await readUrlHandler(post("https://web.ceyo.si/api/read-url", { urls: ["https://example.com/article"] }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ pages: [{ url: "https://example.com/article", title: "T", text: "body" }] });
    expect(mocks.readUrls).toHaveBeenCalledWith(["https://example.com/article"], 9000);
  });

  it("passes an empty list when no urls are given", async () => {
    await readUrlHandler(post("https://web.ceyo.si/api/read-url", {}));
    expect(mocks.readUrls).toHaveBeenCalledWith([], 9000);
  });

  it("returns 502 with empty pages when the core throws", async () => {
    mocks.readUrls.mockRejectedValueOnce(new Error("fetch failed"));
    const res = await readUrlHandler(post("https://web.ceyo.si/api/read-url", { urls: ["https://example.com"] }));
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ pages: [], error: "fetch failed" });
  });
});
