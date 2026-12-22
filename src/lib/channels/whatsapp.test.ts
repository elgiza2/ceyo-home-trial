// @vitest-environment node
import { describe, expect, it } from "vitest";
import { linkUrl, normalizePhone, parseKeikiPayload, unlinkedText, verifyKeikiSignature, welcomeText } from "./whatsapp";

describe("normalizePhone", () => {
  it("normalizes formats", () => {
    expect(normalizePhone("+1 (217) 210-5159")).toBe("+12172105159");
    expect(normalizePhone("201098821812@s.whatsapp.net")).toBe("+201098821812");
    expect(normalizePhone("00201098821812")).toBe("+201098821812");
    expect(normalizePhone("nope")).toBeNull();
    expect(normalizePhone(123)).toBeNull();
  });
});

describe("parseKeikiPayload", () => {
  it("parses external-harness turn", () => {
    const r = parseKeikiPayload({
      type: "keiki.turn", version: 1, turnId: "t1", agentId: "a1",
      conversationId: "+201098821812", channel: "whatsapp",
      messages: [{ text: "سلام", messageId: "m1" }],
      keiki: { turnUrl: "https://onkeiki.com/api/v1/turns/t1" },
    });
    expect(r).toMatchObject({ phone: "+201098821812", text: "سلام", messageId: "m1", turnId: "t1", turnUrl: "https://onkeiki.com/api/v1/turns/t1" });
  });
  it("parses turn.ready dispatch", () => {
    const r = parseKeikiPayload({ type: "turn.ready", conversationId: "+201098821812", channel: "whatsapp", messages: [{ text: "hi", messageId: "m9" }] });
    expect(r).toMatchObject({ phone: "+201098821812", conversationId: "+201098821812", text: "hi" });
  });
  it("parses generic webhook shape and joins messages", () => {
    const r = parseKeikiPayload({ from: "12172105159", text: "hi", messageId: "x" });
    expect(r?.phone).toBe("+12172105159");
  });
  it("ignores non-message events and other channels", () => {
    expect(parseKeikiPayload({ type: "keiki.reaction", conversationId: "+12172105159" })).toBeNull();
    expect(parseKeikiPayload({ type: "keiki.turn", channel: "imessage", conversationId: "+12172105159", messages: [{ text: "hi" }] })).toBeNull();
    expect(parseKeikiPayload(null)).toBeNull();
    expect(parseKeikiPayload({ type: "keiki.turn", conversationId: "+12172105159", messages: [] })).toBeNull();
  });
});

describe("verifyKeikiSignature", () => {
  async function sign(secret: string, t: number, body: string) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`));
    return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  it("accepts valid, rejects tampered/stale/missing", async () => {
    const t = 1_800_000_000, body = '{"a":1}';
    const good = `t=${t},v1=${await sign("whsec_x", t, body)}`;
    expect(await verifyKeikiSignature(body, good, "whsec_x", t * 1000)).toBe(true);
    expect(await verifyKeikiSignature('{"a":2}', good, "whsec_x", t * 1000)).toBe(false);
    expect(await verifyKeikiSignature(body, good, "whsec_x", (t + 1000) * 1000)).toBe(false);
    expect(await verifyKeikiSignature(body, null, "whsec_x", t * 1000)).toBe(false);
    expect(await verifyKeikiSignature(body, "whsec_x", "whsec_x", t * 1000)).toBe(true);
    // Stored without whsec_ prefix still verifies against full-secret HMAC.
    expect(await verifyKeikiSignature(body, good, "x", t * 1000)).toBe(true);
    // Fail closed: no configured secret never verifies, even header === "".
    expect(await verifyKeikiSignature(body, "", "", t * 1000)).toBe(false);
    expect(await verifyKeikiSignature(body, "anything", "", t * 1000)).toBe(false);
    expect(await verifyKeikiSignature(body, "whsec_y", "whsec_x", t * 1000)).toBe(false);
  });
});

describe("texts", () => {
  it("link + welcome", () => {
    expect(linkUrl("abc")).toBe("https://app.ceyo.si/link/whatsapp?code=abc");
    expect(unlinkedText("abc")).toContain("code=abc");
    expect(welcomeText("سيو")).toContain("سيو");
  });
});
