import { describe, expect, it } from "vitest";
import { activityFromJobs, deriveLiveStatus } from "./botProfileData";

const now = Date.parse("2026-12-28T08:57:00Z");
const item = (status: string, at: string) => ({ id: "1", title: "t", detail: "", at, status, kind: "job" as const });

describe("stale active tasks", () => {
  it("old running row does not keep profile Working", () => {
    expect(deriveLiveStatus({ activity: [item("running", "2026-12-15T00:00:00Z")], approvals: [] }, now).status).toBe("available");
  });
  it("fresh running row is Working", () => {
    expect(deriveLiveStatus({ activity: [item("running", "2026-12-28T08:55:00Z")], approvals: [] }, now).status).toBe("working");
  });
  it("mapper relabels stale job interrupted", () => {
    const rows = [{ id: "j1", bot_id: "b1", goal: "g", status: "running", updated_at: "2026-12-15T00:00:00Z", created_at: "2026-12-15T00:00:00Z" }];
    expect(activityFromJobs(rows as never, "b1", false)[0].status).toBe("interrupted");
  });
});
