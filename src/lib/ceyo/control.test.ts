import { describe, expect, it } from "vitest";
import {
  controlRateLimited, isDeviceToken, newDeviceToken, newPairingCode, newPairSecret, sha256Hex,
} from "./control.server";

describe("Ceyo Control link helpers", () => {
  it("pairing code is 6 digits", () => {
    for (let i = 0; i < 20; i++) expect(newPairingCode()).toMatch(/^\d{6}$/);
  });
  it("secrets and device tokens are long and prefixed", () => {
    expect(newPairSecret()).toMatch(/^[a-f0-9]{64}$/);
    const token = newDeviceToken();
    expect(token).toMatch(/^ceyo_ctrl_[a-f0-9]{64}$/);
    expect(isDeviceToken(token)).toBe(true);
    expect(isDeviceToken("ceyo_desk_x")).toBe(false);
    expect(isDeviceToken("")).toBe(false);
  });
  it("hashes are stable sha256 hex, never the raw value", async () => {
    const h = await sha256Hex("123456");
    expect(h).toMatch(/^[a-f0-9]{64}$/);
    expect(h).not.toContain("123456");
    expect(await sha256Hex("123456")).toBe(h);
    expect(await sha256Hex("123457")).not.toBe(h);
  });
  it("rate limit trips after 20 attempts in the window", () => {
    const key = `test-${Math.random()}`;
    for (let i = 0; i < 20; i++) expect(controlRateLimited(key, 1000)).toBe(false);
    expect(controlRateLimited(key, 1000)).toBe(true);
    expect(controlRateLimited(key, 1000 + 11 * 60 * 1000)).toBe(false);
  });
});
