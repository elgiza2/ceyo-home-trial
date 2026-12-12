import { describe, expect, it, vi, beforeEach } from "vitest";
import { handlersOf } from "./testHelpers";

const mocks = vi.hoisted(() => ({
  anything: vi.fn(), chat: vi.fn(), computerAgent: vi.fn(),
  devAgent: vi.fn(), longRun: vi.fn(), manusAdmin: vi.fn(),
  mcp: vi.fn(), readUrl: vi.fn(), renderPdf: vi.fn(), transcribe: vi.fn(), webSearch: vi.fn(),
}));
vi.mock("@/lib/apiHandlers/anything", () => ({ default: mocks.anything }));
vi.mock("@/lib/apiHandlers/chat", () => ({ default: mocks.chat }));
vi.mock("@/lib/apiHandlers/computer-agent", () => ({ default: mocks.computerAgent }));
vi.mock("@/lib/apiHandlers/dev-agent", () => ({ default: mocks.devAgent }));
vi.mock("@/lib/apiHandlers/long-run", () => ({ default: mocks.longRun }));
vi.mock("@/lib/apiHandlers/manus-admin", () => ({ default: mocks.manusAdmin }));
vi.mock("@/lib/apiHandlers/mcp", () => ({ default: mocks.mcp }));
vi.mock("@/lib/apiHandlers/read-url", () => ({ default: mocks.readUrl }));
vi.mock("@/lib/apiHandlers/render-pdf", () => ({ default: mocks.renderPdf }));
vi.mock("@/lib/apiHandlers/transcribe", () => ({ default: mocks.transcribe }));
vi.mock("@/lib/apiHandlers/web-search", () => ({ default: mocks.webSearch }));

import { Route as AnythingRoute } from "./anything";
import { Route as ChatRoute } from "./chat";
import { Route as ComputerAgentRoute } from "./computer-agent";
import { Route as DeepResearchRoute } from "./deep-research";
import { Route as DevAgentRoute } from "./dev-agent";
import { Route as LongRunRoute } from "./long-run";
import { Route as ManusAdminRoute } from "./manus-admin";
import { Route as McpRoute } from "./mcp";
import { Route as ReadUrlRoute } from "./read-url";
import { Route as RenderPdfRoute } from "./render-pdf";
import { Route as TranscribeRoute } from "./transcribe";
import { Route as WebSearchRoute } from "./web-search";

const ROUTES = [
  ["/api/anything", AnythingRoute, mocks.anything],
  ["/api/chat", ChatRoute, mocks.chat],
  ["/api/computer-agent", ComputerAgentRoute, mocks.computerAgent],
  ["/api/deep-research", DeepResearchRoute, mocks.chat], // deep-research reuses the chat handler
  ["/api/dev-agent", DevAgentRoute, mocks.devAgent],
  ["/api/long-run", LongRunRoute, mocks.longRun],
  ["/api/manus-admin", ManusAdminRoute, mocks.manusAdmin],
  ["/api/mcp", McpRoute, mocks.mcp],
  ["/api/read-url", ReadUrlRoute, mocks.readUrl],
  ["/api/render-pdf", RenderPdfRoute, mocks.renderPdf],
  ["/api/transcribe", TranscribeRoute, mocks.transcribe],
  ["/api/web-search", WebSearchRoute, mocks.webSearch],
] as const;

describe("thin apiHandler routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const [, , fn] of ROUTES) fn.mockResolvedValue(new Response("delegated", { status: 200 }));
  });

  it.each(ROUTES)("exposes only POST and OPTIONS for %s", (_path, route) => {
    expect(Object.keys(handlersOf(route)).sort()).toEqual(["OPTIONS", "POST"]);
  });

  it.each(ROUTES)("POST %s passes the exact request to its handler", async (path, route, fn) => {
    const req = new Request(`https://x${path}`, { method: "POST", body: "{}" });
    const res = await handlersOf(route).POST({ request: req });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(req);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("delegated");
  });

  it.each(ROUTES)("OPTIONS %s passes the exact request to its handler", async (path, route, fn) => {
    const req = new Request(`https://x${path}`, { method: "OPTIONS" });
    const res = await handlersOf(route).OPTIONS({ request: req });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(req);
    expect(res.status).toBe(200);
  });

  it.each(ROUTES)("returns the handler response as-is for %s", async (path, route, fn) => {
    fn.mockResolvedValue(new Response("forbidden", { status: 403 }));
    const req = new Request(`https://x${path}`, { method: "POST", body: "{}" });
    const res = await handlersOf(route).POST({ request: req });
    expect(res.status).toBe(403);
    expect(await res.text()).toBe("forbidden");
  });
});
