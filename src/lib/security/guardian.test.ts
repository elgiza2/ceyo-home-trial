import { describe, expect, it } from "vitest";
import {
  buildFindings, buildReport, cairoParts, nextRunAt, scanForSecrets, scoreFindings,
  type SecurityMetrics,
} from "./guardian";

const healthy = (): SecurityMetrics => ({
  headers: [{
    name: "Landing", url: "https://ceyo.si/", status: 200, error: null,
    headers: {
      "strict-transport-security": "max-age=63072000",
      "content-security-policy": "default-src 'self'; frame-ancestors 'self'",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
      "permissions-policy": "camera=(self)",
    },
  }],
  access: [
    { name: "api:security-guardian", url: "https://web.ceyo.si/api/security-guardian", status: 403, sensitiveMarker: false, error: null },
    { name: "file:.env", url: "https://ceyo.si/.env", status: 404, sensitiveMarker: false, error: null },
  ],
  rls: [{ table: "provider_api_keys", anonRows: 0, error: null }],
  corsWildcardWithCredentials: false,
  httpRedirectsToHttps: true,
  apiCacheControl: "no-store",
  secretFindings: [],
  measuredAt: "2026-12-29T02:00:00.000Z",
});

describe("Security Guardian", () => {
  it("healthy metrics produce no findings and score 100", () => {
    const findings = buildFindings(healthy(), "2026-12-29");
    expect(findings).toEqual([]);
    expect(scoreFindings(findings)).toBe(100);
  });
  it("flags missing headers, unauthenticated API, exposed file and anon RLS reads", () => {
    const m = healthy();
    m.headers[0].headers = {};
    m.access[0].status = 200;
    m.access[1] = { ...m.access[1], status: 200, sensitiveMarker: true };
    m.rls[0].anonRows = 1;
    const findings = buildFindings(m, "2026-12-29");
    expect(findings.some((f) => f.category === "Security headers")).toBe(true);
    expect(findings.some((f) => f.category === "Authentication" && f.severity === "high")).toBe(true);
    expect(findings.some((f) => f.category === "Sensitive exposure" && f.severity === "critical")).toBe(true);
    expect(findings.some((f) => f.category === "Database / RLS" && f.severity === "critical")).toBe(true);
    expect(scoreFindings(findings)).toBeLessThan(50);
  });
  it("secret scan masks values and catches service_role JWTs only", () => {
    const fake = "sk_live_1234567890abcdefghij";
    const findings = scanForSecrets(`key=${fake}`, "https://ceyo.si/", "2026-12-29");
    expect(findings).toHaveLength(1);
    expect(JSON.stringify(findings)).not.toContain(fake);
    const jwt = (role: string) =>
      `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.signaturepart`;
    expect(scanForSecrets(jwt("anon"), "x", "2026-12-29")).toEqual([]);
    expect(scanForSecrets(jwt("service_role"), "x", "2026-12-29")[0].severity).toBe("critical");
  });
  it("next run is 04:00 Africa/Cairo", () => {
    const next = new Date(nextRunAt(new Date("2026-12-29T10:00:00Z")));
    expect(cairoParts(next).hour).toBe(4);
  });
  it("report states untested areas instead of claiming secure", () => {
    const report = buildReport({
      runDate: "2026-12-29", kind: "scheduled", status: "completed", score: 100,
      metrics: healthy(), findings: [], fixes: [],
    });
    expect(report).toContain("CEYO DAILY SECURITY REPORT");
    expect(report).toContain("does not prove Ceyo is secure");
  });
});
