import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RawEvent } from "@/lib/agentsky/client";

const mocks = vi.hoisted(() => ({
  events: vi.fn(),
  send: vi.fn(),
  sendInternal: vi.fn(),
  interrupt: vi.fn(),
  requests: vi.fn(),
  editMessage: vi.fn(),
  deleteMessage: vi.fn(),
  retryReply: vi.fn(),
  listener: null as null | ((e: RawEvent) => void),
  changed: null as null | ((id: string) => void),
}));
vi.mock("@/lib/agentsky/client", () => ({
  agentApi: {
    events: mocks.events,
    send: mocks.send,
    sendInternal: mocks.sendInternal,
    interrupt: mocks.interrupt,
    requests: mocks.requests,
    editMessage: mocks.editMessage,
    deleteMessage: mocks.deleteMessage,
    retryReply: mocks.retryReply,
  },
  onSessionChanged: (fn: (id: string) => void) => { mocks.changed = fn; return () => {}; },
  openStream: (_id: string, fn: (e: RawEvent) => void, signal: AbortSignal) => {
    mocks.listener = fn;
    return new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve()));
  },
}));
import { useAgentSession } from "./useAgentSession";

const userEv = (id: string, text: string, at: string): RawEvent =>
  ({ id, type: "user.message", at, content: [{ type: "text", text }] });

describe("useAgentSession — stale completions never touch a newer turn", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("megsy_last_user_id", "chat-owner");
    vi.clearAllMocks();
    mocks.events.mockResolvedValue({ events: [], status: "idle" });
    mocks.requests.mockResolvedValue({ requests: [] });
    mocks.send.mockResolvedValue({ id: "saved-1", type: "user.message", content: [{ type: "text", text: "hi" }] });
    mocks.interrupt.mockResolvedValue(undefined);
  });

  it("stop fallback timer does not clear a turn sent after the stop", async () => {
    const { result } = renderHook(() => useAgentSession("chat-1", "en"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => mocks.listener?.({ id: "run1", type: "session.status_running" }));
    expect(result.current.running).toBe(true);
    vi.useFakeTimers();
    try {
      await act(async () => { await result.current.stop(); });
      // New message inside the 8s fallback window owns running now.
      await act(async () => { result.current.send("new ask"); });
      expect(result.current.running).toBe(true);
      await act(async () => { vi.advanceTimersByTime(9_000); });
      expect(result.current.running).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("failed edit rolls back only that message; arrivals during it survive", async () => {
    mocks.events.mockResolvedValue({
      events: [userEv("u1", "original", "2026-12-21T10:00:00Z")],
      status: "idle",
    });
    let rejectEdit: (e: Error) => void = () => {};
    mocks.editMessage.mockReturnValue(new Promise((_res, rej) => { rejectEdit = rej; }));
    const { result } = renderHook(() => useAgentSession("chat-1", "en"));
    await waitFor(() => expect(result.current.turns).toHaveLength(1));
    let editPromise: Promise<void> = Promise.resolve();
    act(() => { editPromise = result.current.editMessage("u1", "edited").catch(() => {}); });
    // A reply lands while the edit request is in flight.
    act(() => mocks.listener?.({ id: "a1", type: "agent.message", parts: [{ type: "text", text: "fresh reply", stream_id: "s1" }] }));
    await act(async () => { rejectEdit(new Error("edit failed")); await editPromise; });
    const texts = result.current.turns.map((t) => (t.type === "user" ? t.text : t.text));
    expect(texts).toContain("original");
    expect(texts).toContain("fresh reply");
    expect(texts).not.toContain("edited");
  });

  it("a replayed live event after a history reload is not re-added", async () => {
    const { result } = renderHook(() => useAgentSession("chat-1", "en"));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const ev: RawEvent = { id: "a1", type: "agent.message", parts: [{ type: "text", text: "old reply", stream_id: "s1" }] };
    act(() => mocks.listener?.(ev));
    expect(result.current.turns).toHaveLength(1);
    // History reload: idle snapshot without the live-only event.
    mocks.events.mockResolvedValue({ events: [userEv("u1", "ask", "2026-12-21T10:00:00Z")], status: "idle" });
    await act(async () => { mocks.changed?.("chat-1"); });
    await waitFor(() => expect(result.current.turns).toHaveLength(1));
    // Stream replay of the same id must stay dropped (seen union).
    act(() => mocks.listener?.(ev));
    const texts = result.current.turns.map((t) => t.text);
    expect(texts).toEqual(["ask"]);
  });
});
