import { describe, expect, it } from "vitest";
import { buildFindings, buildReport, cairoParts, nextRunAt, scoreMetrics, type GuardianMetrics } from "./guardian";

const metrics = (ttfb: number): GuardianMetrics => ({
  probes: [{ name: "Landing", url: "https://ceyo.si/", ok: true, status: 200, ttfbMs: ttfb, totalMs: ttfb + 100, bytes: 50_000, cache: "HIT", encoding: "br", error: null }],
  dbMs: 50, dbError: null, jsBytes: 100_000, cssBytes: 10_000,
  measuredAt: "2026-12-29T01:00:00.000Z",
});

describe("Performance Guardian", () => {
  it("scores healthy metrics 100 and penalizes slow TTFB", () => {
    expect(scoreMetrics(metrics(200))).toBe(100);
    expect(scoreMetrics(metrics(2000))).toBeLessThan(100);
  });
  it("flags budget breaches and regressions with evidence", () => {
    const findings = buildFindings(metrics(2000), metrics(500));
    expect(findings.some((f) => f.problem.includes("over budget"))).toBe(true);
    expect(findings.some((f) => f.problem.includes("regressed"))).toBe(true);
    expect(findings.every((f) => f.evidence && f.solution)).toBe(true);
  });
  it("next run is 03:00 Africa/Cairo", () => {
    const next = new Date(nextRunAt(new Date("2026-12-29T10:00:00Z")));
    expect(cairoParts(next).hour).toBe(3);
  });
  it("report never invents unmeasured vitals", () => {
    const report = buildReport({ runDate: "2026-12-29", kind: "scheduled", status: "completed", score: 94, metrics: metrics(200), findings: [], fixes: [] });
    expect(report).toContain("CEYO PERFORMANCE DAILY REPORT");
    expect(report).toContain("not measured");
  });
});
