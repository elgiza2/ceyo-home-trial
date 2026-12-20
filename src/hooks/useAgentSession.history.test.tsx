import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RawEvent } from "@/lib/agentsky/client";

const mocks = vi.hoisted(() => ({ events: vi.fn(), changed: null as null | ((id: string) => void) }));
vi.mock("@/lib/agentsky/client", () => ({
  agentApi: { events: mocks.events, send: vi.fn(), requests: async () => ({ requests: [] }) },
  onSessionChanged: (fn: (id: string) => void) => { mocks.changed = fn; return () => {}; },
  openStream: (_id: string, _fn: (e: RawEvent) => void, signal: AbortSignal) =>
    new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve())),
}));
import { useAgentSession } from "./useAgentSession";

const user = (id: string, text: string, at: string): RawEvent => ({ id, type: "user.message", at, content: [{ type: "text", text }] });

describe("useAgentSession — progressive history load", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("megsy_last_user_id", "chat-owner");
    vi.clearAllMocks();
    // Run the background older-page fetch promptly instead of on idle.
    vi.stubGlobal("requestIdleCallback", (cb: () => void) => setTimeout(cb, 0));
    vi.stubGlobal("cancelIdleCallback", (handle: ReturnType<typeof setTimeout>) => clearTimeout(handle));
  });

  it("paints the first page, then merges the older page in the background", async () => {
    const newest = user("u2", "newest", "2026-12-13T10:00:00.000Z");
    const older = user("u1", "older", "2026-12-13T09:00:00.000Z");
    mocks.events.mockImplementation(async (_id: string, opts: { before?: unknown }) =>
      opts?.before
        ? { events: [older], status: "idle", hasMore: false, oldest: { at: older.at, id: older.id } }
        : { events: [newest], status: "idle", hasMore: true, oldest: { at: newest.at, id: newest.id } });
    const { result } = renderHook(() => useAgentSession("chat-1", "en", "bot-1"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(mocks.events).toHaveBeenCalledWith("chat-1", { limit: 40, botIdHint: "bot-1" });
    await waitFor(() => expect(result.current.turns.map((t) => t.id)).toEqual(["u1", "u2"]));
    expect(mocks.events).toHaveBeenCalledWith("chat-1", {
      limit: 110,
      before: { at: newest.at, id: newest.id },
      botIdHint: "bot-1",
    });
    // The completed snapshot is cached for an instant next open.
    const cached = JSON.parse(localStorage.getItem("megsy_cache_v1:chat-owner:events:v3:chat-1") || "{}");
    expect(cached.v.map((e: RawEvent) => e.id)).toEqual(["u1", "u2"]);
  });

  it("an empty history snapshot never erases the chat on screen or its cache", async () => {
    const u1 = user("u1", "hello", "2026-12-13T09:00:00.000Z");
    mocks.events.mockResolvedValueOnce({ events: [u1], status: "idle", hasMore: false, oldest: { at: u1.at, id: u1.id } });
    mocks.events.mockResolvedValue({ events: [], status: "idle", hasMore: false, oldest: null });
    const { result } = renderHook(() => useAgentSession("chat-3", "en"));
    await waitFor(() => expect(result.current.turns.map((t) => t.id)).toEqual(["u1"]));
    act(() => { mocks.changed?.("chat-3"); });
    await waitFor(() => expect(mocks.events.mock.calls.length).toBeGreaterThan(1));
    await act(async () => {});
    expect(result.current.turns.map((t) => t.id)).toEqual(["u1"]);
    const cached = JSON.parse(localStorage.getItem("megsy_cache_v1:chat-owner:events:v3:chat-3") || "{}");
    expect(cached.v.map((e: RawEvent) => e.id)).toEqual(["u1"]);
  });

  it("coalesces reload triggers during a flight into one trailing fetch", async () => {
    let finish: ((value: { events: RawEvent[]; status: string }) => void) | undefined;
    mocks.events.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    mocks.events.mockResolvedValue({ events: [], status: "idle" });
    const { result } = renderHook(() => useAgentSession("chat-2", "en"));
    // Three triggers while the initial load is in flight.
    act(() => { mocks.changed?.("chat-2"); mocks.changed?.("chat-2"); mocks.changed?.("chat-2"); });
    await act(async () => { finish?.({ events: [], status: "idle" }); });
    await waitFor(() => expect(result.current.loading).toBe(false));
    // Initial + exactly one trailing full reload.
    expect(mocks.events).toHaveBeenCalledTimes(2);
    expect(mocks.events.mock.calls[1][1]).toMatchObject({ limit: 150 });
  });
});
