import { describe, expect, it } from "vitest";
import { deriveCallTurnKey, signVoiceTurn, verifyVoiceTurnAny } from "./voiceTurnSign";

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

describe("deriveCallTurnKey (per-call dispatch key)", () => {
  const callId = "11111111-1111-4111-8111-111111111111";
  const userId = "22222222-2222-4222-8222-222222222222";
  const conversationId = "33333333-3333-4333-8333-333333333333";
  const body = JSON.stringify({ kind: "turn", callId, userId, conversationId, transcript: "اعمل كذا" });
  const now = 1_797_312_000_000;
  it("worker signs with dispatch key; server re-derives from its own base secret", () => {
    // LiveKit Cloud injects a DIFFERENT secret into the agent than any copy
    // the website holds — that mismatch 401'd every live turn. The dispatch
    // now carries a key derived from the dispatching server's secret.
    const turnKey = deriveCallTurnKey("server-dispatch-secret", callId, userId, conversationId);
    const sig = signVoiceTurn(turnKey, body, now);
    const candidates = ["pool-copy", "server-dispatch-secret"].map((b) =>
      deriveCallTurnKey(b, callId, userId, conversationId));
    expect(verifyVoiceTurnAny(candidates, body, String(now), sig, now)).toBe(true);
  });
  it("key is bound to the call identity", () => {
    const a = deriveCallTurnKey("s", callId, userId, conversationId);
    expect(deriveCallTurnKey("s", callId, userId, "other-conv")).not.toBe(a);
    expect(deriveCallTurnKey("s", "other-call", userId, conversationId)).not.toBe(a);
    expect(deriveCallTurnKey("other-secret", callId, userId, conversationId)).not.toBe(a);
  });
});
