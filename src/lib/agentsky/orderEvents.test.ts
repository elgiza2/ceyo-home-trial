import { describe, expect, it } from "vitest";
import { insertLiveEvents, orderHistoryEvents } from "./orderEvents";

describe("orderHistoryEvents", () => {
  it("moves an older bubble above newer exchanges and dedupes", () => {
    const out = orderHistoryEvents([
      { id: "u2", type: "user.message", at: "2026-12-13T03:47:00Z" },
      { id: "r2", type: "session.status_running", at: "2026-12-13T03:47:05Z" },
      { id: "a2", type: "agent.message", at: "2026-12-13T03:47:06Z" },
      { id: "i2", type: "session.status_idle" },
      { id: "u1", type: "user.message", at: "2026-12-12T12:10:00Z" },
      { id: "u1", type: "user.message", at: "2026-12-12T12:10:00Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "u2", "r2", "a2", "i2"]);
  });
  it("duplicate ids keep the freshest copy, embedded user does not pull run earlier", () => {
    const out = orderHistoryEvents([
      { id: "u1", type: "user.message", at: "2026-12-13T01:00:00Z" },
      { id: "u1", type: "user.message", at: "2026-12-13T01:00:00Z", edited: true } as never,
      { id: "r1", type: "session.status_running", at: "2026-12-13T01:00:05Z" },
      { id: "u0", type: "user.message", at: "2026-12-12T00:00:00Z" },
      { id: "a1", type: "agent.message", at: "2026-12-13T01:00:06Z" },
      { id: "i1", type: "session.status_idle", at: "2026-12-13T01:00:07Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "r1", "u0", "a1", "i1"]);
    expect((out[0] as never as { edited?: boolean }).edited).toBe(true);
  });
  it("keeps live unstamped events at the end, stable", () => {
    const out = orderHistoryEvents([
      { id: "live", type: "agent.message" },
      { id: "u1", type: "user.message", at: "2026-12-13T00:00:00Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "live"]);
  });
});

describe("insertLiveEvents (realtime/live insert path)", () => {
  const history = [
    { id: "u1", type: "user.message", at: "2026-12-13T01:00:00Z" },
    { id: "r1", type: "session.status_running", at: "2026-12-13T01:00:05Z" },
    { id: "a1", type: "agent.message", at: "2026-12-13T01:00:06Z" },
    { id: "i1", type: "session.status_idle", at: "2026-12-13T01:00:07Z" },
    { id: "u2", type: "user.message", at: "2026-12-13T02:00:00Z" },
  ];
  it("an older-stamped live event lands in chronological position, not at the end", () => {
    const out = insertLiveEvents(history, [
      { id: "u0", type: "user.message", at: "2026-12-12T23:00:00Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u0", "u1", "r1", "a1", "i1", "u2"]);
  });
  it("a live batch between exchanges inserts as one segment, internal order kept", () => {
    const out = insertLiveEvents(history, [
      { id: "rX", type: "session.status_running", at: "2026-12-13T01:30:00Z" },
      { id: "aX", type: "agent.message", at: "2026-12-13T01:30:04Z" },
      { id: "iX", type: "session.status_idle", at: "2026-12-13T01:30:05Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "r1", "a1", "i1", "rX", "aX", "iX", "u2"]);
  });
  it("unstamped live chunks append at the end, stable, duplicates dropped", () => {
    const out = insertLiveEvents(history, [
      { id: "chunk1", type: "agent.message" },
      { id: "u2", type: "user.message", at: "2026-12-13T02:00:00Z" },
      { id: "chunk2", type: "agent.message" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "r1", "a1", "i1", "u2", "chunk1", "chunk2"]);
  });
  it("empty insert returns the existing list untouched", () => {
    expect(insertLiveEvents(history, [])).toBe(history);
  });
});
