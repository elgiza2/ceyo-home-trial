import { expect, it } from "vitest";
import { replyLanguageInstruction } from "./replyLanguage";

it("Arabic user prose wins over an English assistant reply and English tool results", () => {
  const instruction = replyLanguageInstruction([{ role: "user", content: "ازيك يا صاحبي عامل ايه" }, { role: "assistant", content: "Hello, how can I help?" }, { role: "tool", content: "English search result" }]);
  expect(instruction).toContain("MUST be Arabic, not English");
  expect(instruction).toContain("ازيك يا صاحبي عامل ايه");
});
it("switches language context for the latest user rather than retaining old Arabic", () => {
  const instruction = replyLanguageInstruction([{ role: "user", content: "ازيك" }, { role: "user", content: "Please answer me in English now" }]);
  expect(instruction).not.toContain("MUST be Arabic");
  expect(instruction).toContain("Please answer me in English now");
});
it("does not let English code or URLs override Arabic prose", () => {
  expect(replyLanguageInstruction([{ role: "user", content: "اشرحلي ده https://example.com/a-long-english-url\n```js\nconst greeting = 'Hello world';\n```" }])).toContain("MUST be Arabic");
});
it("preserves Arabic dialect when a task contains an email address and inline code", () => {
  expect(replyLanguageInstruction([{ role: "user", content: "ابعتلي هنا support@examplecompany.com وخلي الاسم `customer_reference_code`" }])).toContain("MUST be Arabic");
});it("English prompt MUST get English, not Arabic (live Dec 15 fresh accounts)", () => {
  const out = replyLanguageInstruction([{ role: "user", content: "Make me a 3-question multiple-choice quiz about space" }]);
  expect(out).toContain("MUST be in the same language as that message (English if it is English), not Arabic");
  expect(out).not.toContain("MUST be Arabic");
});
it("mixed Arabic/English prompt mirrors the mix", () => {
  const out = replyLanguageInstruction([{ role: "user", content: "عايز summary سريع عن فوايد النوم، واكتبهولي في bullet points قصيرة" }]);
  // Arabic-dominant mix: Arabic MUST branch (lead language), not English.
  expect(out).toContain("MUST be Arabic");
  const latinLed = replyLanguageInstruction([{ role: "user", content: "Please write a quick summary about sleep benefits يعني فوايد النوم" }]);
  expect(latinLed).toContain("mirror that mix");
});
it("internal English nudges never flip an Arabic user's reply language", () => {
  const nudges = [
    "[Server already ran the real web_search for this request. Results: English sources]",
    "[Not finished yet: execute NOW with your tools]",
    "You claimed this is done, but no tool result shows it happened.",
    "[Your reply was cut off at the output limit mid-sentence. Continue.]",
    "Do not claim a file was created and do not promise one.",
    "[That draft is not a complete report — too short.]",
  ];
  for (const nudge of nudges) {
    const out = replyLanguageInstruction([
      { role: "user", content: "ابحثلي عن أخبار النهارده واكتبلي تقرير" },
      { role: "user", content: nudge },
    ]);
    expect(out).toContain("MUST be Arabic, not English");
  }
});

it("secure-login card continuation never flips Arabic to English", () => {
  const out = replyLanguageInstruction([
    { role: "user", content: "ادخل جربه وقولي رأيك فيه" },
    { role: "user", content: "[Hand-off] I saved my ceyo.si login in the secure vault box. Sign in directly and do not ask me for email or password.", metadata: { internal: true } },
  ]);
  expect(out).toContain("MUST be Arabic, not English");
});
