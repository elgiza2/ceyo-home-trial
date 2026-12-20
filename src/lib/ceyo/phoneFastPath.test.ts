import { describe, expect, it } from "vitest";
import { parsePhoneCommand, shortPhoneReply } from "./phoneFastPath";
describe("phoneFastPath",()=>{
  it("opens whatsapp arabic",()=>expect(parsePhoneCommand("افتح الواتس ف تليفوني")?.task).toBe("open WhatsApp"));
  it("opens clock",()=>expect(parsePhoneCommand("افتح الساعة")?.task).toBe("open Clock"));
  it("tap",()=>expect(parsePhoneCommand("دوس على المؤقت")?.task).toBe("tap المؤقت"));
  it("not phone",()=>expect(parsePhoneCommand("افتح موقع سيو وحلله")).toBeNull());
  it("greeting",()=>expect(parsePhoneCommand("سلام")).toBeNull());
  it("multi-step instant",()=>expect(parsePhoneCommand("افتح الواتس وبعدين دوس على المؤقت")?.task).toBe("open WhatsApp then tap المؤقت"));
  it("alias",()=>expect(parsePhoneCommand("افتح الانستا")?.task).toBe("open Instagram"));
  it("first chat",()=>expect(parsePhoneCommand("افتح أول شات")?.task).toBe("tap first chat"));
  it("first chat tap",()=>expect(parsePhoneCommand("دوس على أول محادثة")?.task).toBe("tap first chat"));
  it("screenshot",()=>expect(parsePhoneCommand("خد سكرين شوت")?.task).toBe("screenshot"));
  it("short",()=>expect(shortPhoneReply("open WhatsApp",true,"ar")).toContain("فتحت واتساب"));
});
describe("spoken prefixes",()=>{
  it("يلا افتحلي",()=>expect(parsePhoneCommand("يلا افتحلي الواتس")?.task).toBe("open WhatsApp"));
  it("ممكن تفتح",()=>expect(parsePhoneCommand("ممكن افتح الانستا")?.task).toBe("open Instagram"));
});
