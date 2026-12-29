import { describe, expect, it } from "vitest";
import { GUARDIANS, cairoParts, dedupeAlerts, deriveStatus, nextRunAt } from "./registry";
import { buildIncidents, buildReliabilityReport, scoreChecks, type CheckResult } from "@/lib/reliability/guardian";
import { buildControlReport, overallScore, overallStatus, type ModuleResult } from "@/lib/control/center";

describe("Guardian registry + scheduling", () => {
  it("has the unified Cairo windows in order", () => {
    expect(GUARDIANS.map((g) => `${g.hour}:${String(g.minute).padStart(2, "0")}`)).toEqual([
      "3:00", "4:00", "5:00", "5:30", "6:00", "6:30", "7:00", "7:30", "8:00", "9:00",
      "9:30", "10:00", "10:30", "11:00", "11:30", "12:00", "12:30", "13:00",
    ]);
  });
  it("next run lands on the Cairo window (winter and summer)", () => {
    for (const from of ["2026-12-29T10:00:00Z", "2026-07-01T10:00:00Z"]) {
      const next = new Date(nextRunAt(5, 0, new Date(from)));
      const p = cairoParts(next);
      expect(p.hour).toBe(5);
      expect(p.minute).toBe(0);
    }
  });
  it("unknown is never healthy; stale runs prove nothing", () => {
    const now = new Date("2026-12-29T12:00:00Z");
    expect(deriveStatus({ score: null, lastRunAt: null, available: true, now })).toBe("unknown");
    expect(deriveStatus({ score: 100, lastRunAt: "2026-12-20T00:00:00Z", available: true, now })).toBe("unknown");
    expect(deriveStatus({ score: 100, lastRunAt: "2026-12-29T03:00:00Z", available: true, now })).toBe("healthy");
    expect(deriveStatus({ score: 30, lastRunAt: "2026-12-29T03:00:00Z", available: true, now })).toBe("critical");
    expect(deriveStatus({ score: 100, lastRunAt: "2026-12-29T03:00:00Z", available: false, now })).toBe("unavailable");
  });
  it("alerts dedupe by key keeping highest severity", () => {
    const alerts = dedupeAlerts([
      { key: "a", severity: "low", module: "X", title: "t", evidence: "e" },
      { key: "a", severity: "critical", module: "X", title: "t", evidence: "e" },
      { key: "b", severity: "medium", module: "Y", title: "t", evidence: "e" },
    ]);
    expect(alerts).toHaveLength(2);
    expect(alerts[0].severity).toBe("critical");
  });
});

const check = (name: string, ok: boolean | null): CheckResult => ({
  name, component: "test", ok, detail: "d", latencyMs: 10,
});

describe("Reliability Guardian logic", () => {
  it("scores measured checks and penalizes unmeasured coverage", () => {
    expect(scoreChecks([check("a", true), check("b", true)])).toBe(100);
    expect(scoreChecks([check("a", true), check("b", null)])).toBeLessThan(100);
    expect(scoreChecks([check("Landing availability", false)])).toBe(0);
  });
  it("classifies core failures critical and unmeasured as incidents", () => {
    const incidents = buildIncidents(
      [check("Landing availability", false), check("SLO events table", null), check("ok", true)],
      "2026-12-29",
    );
    expect(incidents).toHaveLength(2);
    expect(incidents[0].severity).toBe("critical");
    expect(incidents[1].evidence).toContain("not measured");
  });
  it("report states uncovered areas honestly", () => {
    const report = buildReliabilityReport({
      runDate: "2026-12-29", kind: "scheduled", status: "completed", score: 90,
      metrics: { checks: [check("a", true)], measuredAt: "2026-12-29T03:00:00Z" },
      incidents: [], recoveries: [],
    });
    expect(report).toContain("CEYO RELIABILITY DAILY REPORT");
    expect(report).toContain("Not covered");
  });
});

describe("Control Center aggregation", () => {
  const mod = (status: ModuleResult["status"], score: number | null): ModuleResult => ({
    id: "quality", name: "Q", status, score, detail: "", lastRunAt: null,
    nextRunAt: "2026-12-30T04:00:00Z", findings: [],
  });
  it("overall score averages measured modules only", () => {
    expect(overallScore([mod("healthy", 100), mod("unknown", null), mod("warning", 60)])).toBe(80);
    expect(overallScore([mod("unknown", null)])).toBeNull();
  });
  it("after-fix report separates fixes, pending approvals and unknowns", () => {
    const report = buildControlReport({
      runDate: "2026-12-29", kind: "scheduled:ecosystem", alerts: [],
      modules: [
        { ...mod("warning", 80), fixes: ["transient sitemap probe recovered on safe retry"],
          findings: [{ problem: "robots change", evidence: "live", risk: "medium", status: "pending-approval" }] },
        { ...mod("unknown", null), id: "backup", name: "Backup", detail: "not verifiable" },
      ],
    });
    expect(report).toContain("Safe fixes applied automatically");
    expect(report).toContain("transient sitemap probe recovered");
    expect(report).toContain("Pending approval (not applied automatically)");
    expect(report).toContain("Unknown / not measured");
    expect(report).toContain("Backup: not verifiable");
  });
  it("overall status never calls unknown healthy", () => {
    expect(overallStatus([mod("healthy", 100), mod("healthy", 90)])).toBe("healthy");
    expect(overallStatus([mod("healthy", 100), mod("unknown", null)])).toBe("warning");
    expect(overallStatus([mod("unknown", null)])).toBe("unknown");
    expect(overallStatus([mod("healthy", 100), mod("critical", 0)])).toBe("critical");
  });
});
