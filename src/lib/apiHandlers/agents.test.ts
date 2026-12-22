// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  mcp: vi.fn(),
  devAgent: vi.fn(),
  computerAgent: vi.fn(),
  devAdmin: vi.fn(),
  manusAdmin: vi.fn(),
  longRun: vi.fn(),
}));
vi.mock("../api/apiGuard", () => ({
  guardApiRequest: (...args: unknown[]) => mocks.guard(...args),
  // manus-admin uses guardPublicRequest, which only rate-limits.
  guardPublicRequest: () => ({ ok: true, status: 200 }),
  guardResponse: (result: { status: number; error?: string }, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify({ error: result.error ?? "Unauthorized" }), { status: result.status, headers }),
}));
vi.mock("../api/authenticateRequest", () => ({
  apiHeaders: () => ({ "Content-Type": "application/json" }),
}));
vi.mock("../mcp/gatewayCore.server", () => ({
  handleMcpGateway: (...args: unknown[]) => mocks.mcp(...args),
}));
vi.mock("../devagent/core", () => ({
  handleDevAgent: (...args: unknown[]) => mocks.devAgent(...args),
}));
vi.mock("../manus/agentCore.server", () => ({
  handleComputerAgent: (...args: unknown[]) => mocks.computerAgent(...args),
}));
vi.mock("../devagent/adminCore", () => ({
  handleDevAdmin: (...args: unknown[]) => mocks.devAdmin(...args),
}));
vi.mock("../manus/adminCore.server", () => ({
  handleManusAdmin: (...args: unknown[]) => mocks.manusAdmin(...args),
}));
vi.mock("../longrun/core.server", () => ({
  handleLongRun: (...args: unknown[]) => mocks.longRun(...args),
}));

vi.mock("@/lib/ceyo/usage.server", () => ({ chargeUsage: vi.fn().mockResolvedValue(undefined), recordDailyTokens: vi.fn().mockResolvedValue(undefined) }));
import mcpHandler from "./mcp";
import devAgentHandler from "./dev-agent";
import computerAgentHandler from "./computer-agent";
import manusAdminHandler from "./manus-admin";
import longRunHandler from "./long-run";

const post = (url: string, body?: unknown) =>
  new Request(url, { method: "POST", headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.guard.mockResolvedValue({ ok: true, status: 200, userId: "u1" });
  mocks.mcp.mockResolvedValue({ status: 200, body: { ok: true } });
  mocks.devAgent.mockResolvedValue({ status: 200, body: { ok: true } });
  mocks.computerAgent.mockResolvedValue({ status: 200, body: { ok: true } });
  mocks.devAdmin.mockResolvedValue({ status: 200, body: { ok: true } });
  mocks.manusAdmin.mockResolvedValue({ status: 200, body: { ok: true } });
  mocks.longRun.mockResolvedValue({ status: 200, body: { ok: true } });
});

afterEach(() => {
  delete process.env.M_ADMIN_PASSWORD;
});

function methodChecks(handlerFn: (req: Request) => Promise<Response>, url: string, methodBody: Record<string, unknown> = { error: "Method not allowed" }) {
  return [
    it("answers OPTIONS", async () => {
      expect((await handlerFn(new Request(url, { method: "OPTIONS" }))).status).toBe(200);
    }),
    it("rejects non-POST", async () => {
      const res = await handlerFn(new Request(url, { method: "GET" }));
      expect(res.status).toBe(405);
      expect(await res.json()).toEqual(methodBody);
    }),
  ];
}

describe("mcp handler", () => {
  // The mcp handler answers method errors with { ok: false, error }.
  methodChecks(mcpHandler, "https://web.ceyo.si/api/mcp", { ok: false, error: "Method not allowed" });
  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await mcpHandler(post("https://web.ceyo.si/api/mcp", { action: "list" }))).status).toBe(401);
    expect(mocks.mcp).not.toHaveBeenCalled();
  });
  it("delegates the body (plus the bearer token) to the gateway core", async () => {
    const res = await mcpHandler(post("https://web.ceyo.si/api/mcp", { action: "list_tools" }));
    expect(res.status).toBe(200);
    // The handler adds `token` from the Authorization header (none here),
    // and does not pass the user id.
    expect(mocks.mcp).toHaveBeenCalledWith({ action: "list_tools", token: undefined });
  });
  it("returns 500 with ok:false when the gateway throws", async () => {
    mocks.mcp.mockRejectedValueOnce(new Error("gateway down"));
    const res = await mcpHandler(post("https://web.ceyo.si/api/mcp", {}));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: "gateway down" });
  });
});

describe("dev-agent handler", () => {
  methodChecks(devAgentHandler, "https://web.ceyo.si/api/dev-agent");
  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await devAgentHandler(post("https://web.ceyo.si/api/dev-agent", { task: "x" }))).status).toBe(401);
    expect(mocks.devAgent).not.toHaveBeenCalled();
  });
  it("delegates the parsed payload to the dev agent core", async () => {
    const res = await devAgentHandler(post("https://web.ceyo.si/api/dev-agent", { task: "build" }));
    expect(res.status).toBe(200);
    // handleDevAgent takes the payload only — no user id, request or headers.
    expect(mocks.devAgent).toHaveBeenCalledWith({ task: "build" });
  });
});

describe("computer-agent handler", () => {
  methodChecks(computerAgentHandler, "https://web.ceyo.si/api/computer-agent");
  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await computerAgentHandler(post("https://web.ceyo.si/api/computer-agent", { task: "x" }))).status).toBe(401);
    expect(mocks.computerAgent).not.toHaveBeenCalled();
  });
  it("delegates the parsed payload to the computer agent core", async () => {
    await computerAgentHandler(post("https://web.ceyo.si/api/computer-agent", { task: "browse" }));
    expect(mocks.computerAgent).toHaveBeenCalledWith({ task: "browse" });
  });
});

describe("manus-admin handler", () => {
  methodChecks(manusAdminHandler, "https://web.ceyo.si/api/manus-admin");
  it("does not consult the authenticated guard — the password travels in the payload", async () => {
    // guardPublicRequest only rate-limits; the admin password is checked
    // inside the core, so a failing guardApiRequest changes nothing here.
    // (Use mockResolvedValue, not Once: this handler never calls the guard,
    // so a Once would leak into the next test's guard call.)
    mocks.guard.mockResolvedValue({ ok: false, status: 401, error: "Unauthorized" });
    await manusAdminHandler(post("https://web.ceyo.si/api/manus-admin", { action: "list", password: "pw" }));
    expect(mocks.manusAdmin).toHaveBeenCalled();
  });
  it("routes provider=freestyle actions to the dev admin core", async () => {
    process.env.M_ADMIN_PASSWORD = "admin-pw";
    await manusAdminHandler(post("https://web.ceyo.si/api/manus-admin?provider=freestyle", { action: "list", password: "pw" }));
    expect(mocks.devAdmin).toHaveBeenCalledWith({ action: "list", password: "pw" }, "admin-pw");
    expect(mocks.manusAdmin).not.toHaveBeenCalled();
  });
  it("routes default actions to the manus admin core", async () => {
    process.env.M_ADMIN_PASSWORD = "admin-pw";
    await manusAdminHandler(post("https://web.ceyo.si/api/manus-admin", { action: "list", password: "pw" }));
    expect(mocks.manusAdmin).toHaveBeenCalledWith({ action: "list", password: "pw" }, "admin-pw");
    expect(mocks.devAdmin).not.toHaveBeenCalled();
  });
  it("answers 500 with the error instead of letting a core throw propagate", async () => {
    mocks.manusAdmin.mockRejectedValueOnce(new Error("admin down"));
    const res = await manusAdminHandler(post("https://web.ceyo.si/api/manus-admin", { action: "list" }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "admin down" });
  });
});

describe("long-run handler", () => {
  methodChecks(longRunHandler, "https://web.ceyo.si/api/long-run");
  it("returns the guard response when unauthenticated", async () => {
    mocks.guard.mockResolvedValueOnce({ ok: false, status: 401, error: "Unauthorized" });
    expect((await longRunHandler(post("https://web.ceyo.si/api/long-run", { task: "x" }))).status).toBe(401);
    expect(mocks.longRun).not.toHaveBeenCalled();
  });
  it("delegates the parsed payload to the long-run core", async () => {
    await longRunHandler(post("https://web.ceyo.si/api/long-run", { task: "long job" }));
    expect(mocks.longRun).toHaveBeenCalledWith({ task: "long job" });
  });
  it("returns 500 when the core throws", async () => {
    mocks.longRun.mockRejectedValueOnce(new Error("long run failed"));
    const res = await longRunHandler(post("https://web.ceyo.si/api/long-run", {}));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "long run failed" });
  });
});
