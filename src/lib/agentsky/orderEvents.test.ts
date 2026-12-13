import { describe, expect, it } from "vitest";
import { orderHistoryEvents } from "./orderEvents";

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
  it("keeps live unstamped events at the end, stable", () => {
    const out = orderHistoryEvents([
      { id: "live", type: "agent.message" },
      { id: "u1", type: "user.message", at: "2026-12-13T00:00:00Z" },
    ]);
    expect(out.map((e) => e.id)).toEqual(["u1", "live"]);
  });
});
