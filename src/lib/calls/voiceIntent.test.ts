import { beforeEach, describe, expect, it } from "vitest";
import { captureVoiceCallIntent, consumeVoiceCallIntent, peekVoiceCallIntent } from "./voiceIntent";

describe("voice call intent (?voice=1 auto-start)", () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, "", "/");
  });

  it("captures /chat?voice=1, strips it, and keeps it for both consumers", () => {
    window.history.replaceState(null, "", "/chat?voice=1");
    expect(captureVoiceCallIntent()).toBe(true);
    expect(window.location.pathname + window.location.search).toBe("/chat");
    // Second consumer (AgentHubPage vs CallHost race) still sees it…
    expect(captureVoiceCallIntent()).toBe(true);
    expect(peekVoiceCallIntent()).toBe(true);
    // …until CallHost consumes it; then a reload can never restart a call.
    expect(consumeVoiceCallIntent()).toBe(true);
    expect(peekVoiceCallIntent()).toBe(false);
    expect(captureVoiceCallIntent()).toBe(false);
  });

  it("still honours the older ?ceyoCall=1 quick-call param", () => {
    window.history.replaceState(null, "", "/?ceyoCall=1&chat=bot%3Ax");
    expect(captureVoiceCallIntent()).toBe(true);
    expect(window.location.search).toBe("?chat=bot%3Ax");
  });

  it("ignores other values and expires a stale intent", () => {
    window.history.replaceState(null, "", "/?voice=0");
    expect(captureVoiceCallIntent()).toBe(false);
    sessionStorage.setItem("ceyo:voice-call-intent", String(Date.now() - 121_000));
    expect(peekVoiceCallIntent()).toBe(false);
    expect(sessionStorage.getItem("ceyo:voice-call-intent")).toBeNull();
  });
});
