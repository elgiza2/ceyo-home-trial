import { describe, expect, it } from "vitest";
import { signVoiceTurn, verifyVoiceTurnAny } from "./voiceTurnSign";

describe("verifyVoiceTurnAny", () => {
  const body = JSON.stringify({ kind: "turn", transcript: "اعمل كذا" });
  const now = 1_797_312_000_000;
  it("accepts the worker copy when stores hold different copies", () => {
    const sig = signVoiceTurn("worker-livekit-secret", body, now);
    expect(verifyVoiceTurnAny(["pool-explicit", "", "worker-livekit-secret", null], body, String(now), sig, now)).toBe(true);
  });
  it("rejects unknown secrets and stale timestamps", () => {
    const sig = signVoiceTurn("worker-livekit-secret", body, now);
    expect(verifyVoiceTurnAny(["other"], body, String(now), sig, now)).toBe(false);
    expect(verifyVoiceTurnAny(["worker-livekit-secret"], body, String(now), sig, now + 10 * 60_000)).toBe(false);
  });
});
