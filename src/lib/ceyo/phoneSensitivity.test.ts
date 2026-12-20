import { describe, expect, it } from "vitest";
import { isSensitivePhoneTask, voiceApprovalDecision } from "./phoneSensitivity";
describe("phone sensitivity", () => {
  it("ordinary control is immediate", () => {
    for (const t of ["open Clock then tap Timer then tap Start", "open WhatsApp then scroll down", "افتح الساعة ودوس المؤقت", "read the screen"]) expect(isSensitivePhoneTask(t)).toBe(false);
  });
  it("consequential steps are sensitive", () => {
    for (const t of ["send a message to Ahmed", "tap Delete", "pay the bill", "call Mohamed", "ابعت رسالة لأحمد", "احذف الصورة", "install the app"]) expect(isSensitivePhoneTask(t)).toBe(true);
  });
  it("voice decisions", () => {
    expect(voiceApprovalDecision("وافق")).toBe("approve");
    expect(voiceApprovalDecision("yes, do it".replace(",",""))).toBeNull();
    expect(voiceApprovalDecision("approve")).toBe("approve");
    expect(voiceApprovalDecision("إلغاء")).toBe("deny");
    expect(voiceApprovalDecision("open Clock")).toBeNull();
  });
});
