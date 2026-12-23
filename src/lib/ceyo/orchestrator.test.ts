import { describe, expect, it } from "vitest";
import { detectReplyLanguage, distributionDirective, isSmallTalk, languageMismatch, planDistribution, splitRequest } from "./orchestrator";

describe("language lock (screenshot failure)", () => {
  it("detects the Spanish and English messages sent to an Arabic user", () => {
    expect(detectReplyLanguage("Parece que la llamada fue muy breve, no terminaste de contarme qué necesitas. Si quieres, escríbeme en el chat con lo que necesitas y te ayudo.")).toBe("es");
    expect(detectReplyLanguage("Hey Jackson, I'm here if you need anything! It sounds like you were trying to ask something but we didn't get to a clear question.")).toBe("en");
    expect(languageMismatch("هلا !", "Parece que la llamada fue muy breve, no terminaste de contarme qué necesitas. Si quieres, escríbeme en el chat con lo que necesitas y te ayudo.")).toBe(true);
    expect(languageMismatch("هلا !", "Hey Jackson, I'm here if you need anything! Feel free to reach out whenever you're ready and I'll help you out.")).toBe(true);
  });
  it("Arabic reply to Arabic user passes; short replies pass", () => {
    expect(languageMismatch("اعمل تقرير عن التونة", "تمام، التقرير جاهز وكل النتائج موجودة في الملف اللي بعتهولك فوق، ولو عايز تعديل قولي وأنا أظبطه على طول.")).toBe(false);
    expect(languageMismatch("هلا", "Hello!")).toBe(false);
  });
  it("Hindi user gets Hindi; English/French replies to Hindi are held", () => {
    expect(detectReplyLanguage("नमस्ते, मैं थॉमस हूँ और मुझे अपने काम के लिए मदद चाहिए")).toBe("hi");
    expect(languageMismatch("नमस्ते, मैं थॉमस हूँ और मुझे अपने काम के लिए मदद चाहिए", "Hello Thomas, I am here to help you with your work and anything else you need today.")).toBe(true);
    expect(languageMismatch("नमस्ते, मैं थॉमस हूँ", "नमस्ते थॉमस, मैं आपकी मदद के लिए यहाँ हूँ और आपके काम में पूरी सहायता करूँगा।")).toBe(false);
    expect(languageMismatch("Bonjour, je suis Thomas et j'ai besoin d'aide pour mon travail", "Hello Thomas, I am here to help you with your work and anything else you need today.")).toBe(true);
    expect(languageMismatch("Hallo, ich bin Thomas und brauche Hilfe bei meiner Arbeit", "Hello Thomas, I am here to help you with your work and anything else you need today.")).toBe(true);
  });
  it("explicit translation deliverable passes", () => {
    expect(languageMismatch("ترجم ده للإنجليزي: أنا جاهز للشغل بكرة الصبح بدري", "I am ready for work tomorrow morning early, and I will bring everything you asked for with me.")).toBe(false);
  });
});

describe("small talk never becomes a task", () => {
  it("greetings and thanks", () => {
    for (const t of ["هلا !", "أهلين", "ازيك", "شكرا", "hi", "hello", "تمام"]) expect(isSmallTalk(t)).toBe(true);
    expect(planDistribution("هلا !")).toBeNull();
  });
  it("real asks are not small talk", () => {
    expect(isSmallTalk("ابحث عن أخبار الذكاء الاصطناعي")).toBe(false);
    expect(isSmallTalk("اعمل ملف PDF")).toBe(false);
  });
});

describe("internal distribution", () => {
  it("splits compound Arabic requests into parallel lanes + verifier", () => {
    const lanes = planDistribution("ابحث عن أحدث أخبار الذكاء الاصطناعي واعمل ملف PDF بالتقرير واحسب 654321 في 789");
    expect(lanes).not.toBeNull();
    expect(lanes!.length).toBeGreaterThanOrEqual(3);
    expect(lanes![lanes!.length - 1].worker).toBe("verifier");
    expect(lanes!.some((l) => l.kind === "research" && l.parallel)).toBe(true);
  });
  it("single substantive ask still gets a work lane + verifier", () => {
    const lanes = planDistribution("اكتب خطة تسويق كاملة لمنتج جديد لمدة ثلاثين يوم");
    expect(lanes).toHaveLength(2);
    expect(lanes![0].kind).toBe("writing");
  });
  it("numbered lists split per item", () => {
    expect(splitRequest("1. ابحث عن الأسعار\n2. اعمل جدول مقارنة\n3. ابعت النتيجة")).toHaveLength(3);
  });
  it("directive locks language and hides mechanics", () => {
    const lanes = planDistribution("ابحث عن أخبار اليوم واعمل ملف بالتقرير")!;
    const d = distributionDirective(lanes, "ابحث عن أخبار اليوم واعمل ملف بالتقرير");
    expect(d).toContain("internal-orchestrator");
    expect(d).toContain("Arabic");
    expect(d).toContain("NEVER mention lanes");
  });
});
