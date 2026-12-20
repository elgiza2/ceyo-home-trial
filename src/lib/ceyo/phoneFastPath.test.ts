import { describe, expect, it } from "vitest";
import { parsePhoneCommand, shortPhoneReply } from "./phoneFastPath";
describe("phoneFastPath",()=>{
  it("opens whatsapp arabic",()=>expect(parsePhoneCommand("افتح الواتس ف تليفوني")?.task).toBe("open WhatsApp"));
  it("opens clock",()=>expect(parsePhoneCommand("افتح الساعة")?.task).toBe("open Clock"));
  it("tap",()=>expect(parsePhoneCommand("دوس على المؤقت")?.task).toBe("tap المؤقت"));
  it("not phone",()=>expect(parsePhoneCommand("افتح موقع سيو وحلله")).toBeNull());
  it("greeting",()=>expect(parsePhoneCommand("سلام")).toBeNull());
  it("short",()=>expect(shortPhoneReply("open WhatsApp",true,"ar")).toContain("فتحت واتساب"));
});
