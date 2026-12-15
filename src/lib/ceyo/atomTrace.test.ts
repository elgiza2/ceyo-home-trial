import { describe, expect, it } from "vitest";
import { ATOMS, diagnoseJob, slotBlockers } from "./atomTrace";

const now = Date.parse("2026-12-15T14:00:00Z");
const old = "2026-12-15T12:00:00Z";

describe("atom trace", () => {
  it("registry covers site/app/agent/ai/voice/jobs/db/payments/integrations", () => {
    expect(ATOMS.map((a) => a.id)).toEqual(
      expect.arrayContaining(["site", "app", "agent", "ai", "voice", "jobs", "db", "payments", "integrations"]),
    );
  });
  it("waiting_user never blocks the slot", () => {
    expect(slotBlockers([{ status: "waiting_user" }, { status: "queued" }])).toEqual([]);
    expect(slotBlockers([{ status: "running" }])).toHaveLength(1);
  });
  it("fish report queued behind a waiting task is diagnosed as the old block", () => {
    const d = diagnoseJob(
      { id: "fish", status: "queued", goal: "تقرير عن السمكة", updated_at: old },
      [{ id: "other", status: "waiting_user" }],
      { now },
    );
    expect(d.code).toBe("queued_behind_waiting");
    expect(d.stuck).toBe(true);
  });
  it("queued with nothing ahead = lost trigger/tick", () => {
    expect(diagnoseJob({ id: "a", status: "queued", updated_at: old }, [], { now }).code).toBe("queued_no_trigger");
  });
  it("completed without a delivered message is flagged", () => {
    expect(diagnoseJob({ id: "a", status: "completed" }, [], { now, deliveredMessage: false }).code)
      .toBe("completed_not_delivered");
  });
  it("expired lease and providers_down are named plainly", () => {
    expect(diagnoseJob({ id: "a", status: "running", lease_until: old }, [], { now }).code).toBe("lease_expired");
    expect(diagnoseJob({ id: "a", status: "queued", error: "waiting:providers_down", updated_at: old }, [], { now }).code)
      .toBe("providers_down");
  });
});
