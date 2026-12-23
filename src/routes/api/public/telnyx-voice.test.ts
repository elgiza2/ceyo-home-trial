import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { handlersOf, post } from "../testHelpers";

const { mockSync } = vi.hoisted(() => ({ mockSync: vi.fn() }));
vi.mock("@/lib/phone/telnyx.server", () => ({ syncByCallControlId: mockSync }));

import { Route } from "./telnyx-voice";

const call = (body: unknown) =>
  post(Route, body, { url: "https://x/api/public/telnyx-voice" });

describe("POST /api/public/telnyx-voice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("acknowledges with 204 for a malformed JSON body", async () => {
    const res = await handlersOf(Route).POST({
      request: new Request("https://x/api/public/telnyx-voice", { method: "POST", body: "{not json" }),
    });
    expect(res.status).toBe(204);
    expect(mockSync).not.toHaveBeenCalled();
  });

  it.each([
    [null],
    [undefined],
    [{}],
    [{ data: null }],
    [{ data: {} }],
    [{ data: { event_type: "call.answered" } }],
    [{ data: { event_type: "call.answered", payload: {} } }],
    [{ data: { event_type: "call.answered", payload: { call_control_id: "abc" } } }],
    [{ data: { event_type: "x".repeat(101), payload: { call_control_id: "abc" } } }],
    [{ data: { event_type: "call.hangup", payload: { call_control_id: "" } } }],
    [{ data: { event_type: "call.hangup", payload: { call_control_id: "x".repeat(301) } } }],
  ])("acknowledges with 204 and never syncs for %j", async (body) => {
    const res = await call(body);
    expect(res.status).toBe(204);
    expect(mockSync).not.toHaveBeenCalled();
  });

  it.each([
    ["call.hangup"],
    ["call.conversation.ended"],
    ["call.conversation_insights.generated"],
  ])("syncs the call when %s arrives with a call control id", async (eventType) => {
    const res = await call({
      data: { event_type: eventType, payload: { call_control_id: `v2:${eventType}`, extra: "ignored" } },
    });
    expect(res.status).toBe(204);
    expect(mockSync).toHaveBeenCalledWith(`v2:${eventType}`);
    expect(mockSync).toHaveBeenCalledTimes(1);
  });

  it("accepts a finishing event with extra payload fields (passthrough)", async () => {
    const res = await call({
      data: {
        event_type: "call.hangup",
        payload: { call_control_id: "id-unique-1", call_session_id: "s", state: "done" },
        occurred_at: "2026-12-11T00:00:00Z",
      },
    });
    expect(res.status).toBe(204);
    expect(mockSync).toHaveBeenCalledWith("id-unique-1");
  });

  it("still answers 204 when the sync throws", async () => {
    mockSync.mockRejectedValue(new Error("telnyx down"));
    const res = await call({
      data: { event_type: "call.hangup", payload: { call_control_id: "id-unique-2" } },
    });
    expect(res.status).toBe(204);
    expect(console.error).toHaveBeenCalledWith("telnyx-voice sync failed", "telnyx down");
  });

  it("accepts an event_type of exactly 100 chars", async () => {
    const res = await call({
      data: { event_type: "call.hangup", payload: { call_control_id: "id-unique-3" } },
    });
    expect(res.status).toBe(204);
    expect(mockSync).toHaveBeenCalled();
  });
});
