import { describe, expect, it } from "vitest";
import { callLanguage, scriptLanguage } from "./callLanguage.server";

describe("scriptLanguage", () => {
  it.each([
    ["hello world", "en"],
    ["Hello, how are you today?", "en"],
    ["abcdef", "en"],
    ["a b c d e f", "en"],
    ["abc123def", "en"],
    ["مرحبا بالعالم", "ar"],
    ["مرحباا", "ar"],
    ["سلام دنیا", "ar"],
    ["مرحبا! كيف حالك؟", "ar"],
    ["١٢٣٤٥٦", "ar"],
    ["hello مرحبا", "ar"],
    ["abc مرحبا", "ar"],
    ["hello world مرحبا", "en"],
    ["abcdef مرحبا", "en"],
    ["Hello, كيفك", "en"],
    ["ok مرحبا بالعالم", "ar"],
  ])("scriptLanguage(%s) = %s", (text, expected) => {
    expect(scriptLanguage(text as string)).toBe(expected);
  });

  it.each(["", "hi", "ok", "مرحبا", "abcde", "123456", "!!!", "a b", "مرح", "ab 12"])(
    "scriptLanguage(%s) = null (too little text)",
    (text) => {
      expect(scriptLanguage(text as string)).toBeNull();
    },
  );

  it("ties go to Arabic", () => {
    expect(scriptLanguage("abc مرحبا")).toBe("ar");
    expect(scriptLanguage("hello مرحبا")).toBe("ar");
  });
  it("counts Arabic-Indic digits as Arabic script", () => {
    expect(scriptLanguage("١٢٣٤٥٦")).toBe("ar");
  });
});

function chain(result: unknown) {
  const c: any = {
    select: () => c,
    eq: () => c,
    order: () => c,
    limit: async () => result,
    maybeSingle: async () => result,
  };
  return c;
}
function db(messages: unknown, profile: unknown, throwMessages = false, throwProfiles = false) {
  return {
    from: (table: string) => {
      if (table === "messages") {
        const c = chain({ data: messages });
        if (throwMessages) c.limit = async () => { throw new Error("db down"); };
        return c;
      }
      const c = chain({ data: profile });
      if (throwProfiles) c.maybeSingle = async () => { throw new Error("db down"); };
      return c;
    },
  } as any;
}

describe("callLanguage", () => {
  it("uses recent Arabic messages over profile and hint", async () => {
    const d = db(
      [{ content: "مرحبا بالعالم كيف حالك" }, { content: "تمام الحمد لله" }],
      { language: "en" },
    );
    await expect(callLanguage(d, "u1", "en")).resolves.toBe("ar");
  });
  // Arabic-wins (2026-12-15): an Arabic profile/hint is decisive even when
  // recent typed messages are English work prompts — English STT garbles
  // Arabic speech, so English messages must never outweigh it.
  it("keeps Arabic from the profile/hint over recent English messages", async () => {
    const d = db([{ content: "hello world, how are you doing today" }], { language: "ar" });
    await expect(callLanguage(d, "u1", "ar")).resolves.toBe("ar");
  });
  it("joins the last 12 messages before deciding", async () => {
    const d = db(
      Array.from({ length: 12 }, () => ({ content: "مرحبا" })),
      { language: "en" },
    );
    await expect(callLanguage(d, "u1", "en")).resolves.toBe("ar");
  });
  it("skips null message content", async () => {
    const d = db(
      [{ content: null }, { content: "hello world today friend" }],
      { language: "en" },
    );
    await expect(callLanguage(d, "u1", "en")).resolves.toBe("en");
  });
  it("falls back to the profile language when messages are too short", async () => {
    const d = db([{ content: "hi" }], { language: "ar" });
    await expect(callLanguage(d, "u1", "en")).resolves.toBe("ar");
  });
  it.each([
    ["arabic", "ar"],
    ["ara", "ar"],
    ["english", "en"],
    ["AR", "ar"],
    ["en-US", "en"],
    ["eng", "en"],
    ["fr", "fr"],
    ["de-DE", "de"],
  ])("profile language %s -> %s", async (lang, expected) => {
    const d = db([], { language: lang });
    await expect(callLanguage(d, "u1", "")).resolves.toBe(expected);
  });
  it("falls back to the hint when there is no profile language", async () => {
    const d = db([], { language: null });
    await expect(callLanguage(d, "u1", "fr")).resolves.toBe("fr");
  });
  it("falls back to the hint when the profile row is missing", async () => {
    const d = db([], null);
    await expect(callLanguage(d, "u1", "de")).resolves.toBe("de");
  });
  it.each([
    ["", "en"],
    ["e", "en"],
    ["EN", "en"],
    ["xx", "xx"],
    ["1a", "en"],
    ["eng", "en"],
    ["FR", "fr"],
  ])("hint %s -> %s", async (hint, expected) => {
    const d = db([], null);
    await expect(callLanguage(d, "u1", hint as string)).resolves.toBe(expected);
  });
  it("falls back to the profile when the messages query throws", async () => {
    const d = db([], { language: "ar" }, true);
    await expect(callLanguage(d, "u1", "en")).resolves.toBe("ar");
  });
  it("falls back to the hint when both queries throw", async () => {
    const d = db([], { language: "ar" }, true, true);
    await expect(callLanguage(d, "u1", "fr")).resolves.toBe("fr");
  });
  it("defaults to English when everything is empty", async () => {
    const d = db([], null);
    await expect(callLanguage(d, "u1")).resolves.toBe("en");
    await expect(callLanguage(d, "u1", "")).resolves.toBe("en");
  });
  it("ignores a profile language longer than two letters after slicing", async () => {
    const d = db([], { language: "zzz" });
    await expect(callLanguage(d, "u1", "en")).resolves.toBe("zz");
  });
});
