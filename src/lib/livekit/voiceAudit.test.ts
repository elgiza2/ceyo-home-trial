// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SpeechSentenceStream } from "./session";
import { decodeWav, transcribePcm } from "./speech.server";
import { resolveLanguage } from "@/lib/audio/agentVoice";
import { clampCallPosition } from "@/lib/audio/callPosition";
import { createPcmResampler } from "@/lib/audio/callInput";
import { callLanguage } from "@/lib/calls/callLanguage.server";

describe("voice audit fixes", () => {
  it("speaks sentences after a code fence whose closing marker is split across chunks", () => {
    const s = new SpeechSentenceStream();
    const out = [
      ...s.push("Before. ```js\nconst x = 1;\n`"),
      ...s.push("``\nAfter the code. Done now."),
      ...s.flush(),
    ];
    expect(out.join(" ")).toContain("Before.");
    expect(out.join(" ")).toContain("After the code.");
    expect(out.join(" ")).toContain("Done now.");
    expect(out.join(" ")).not.toContain("const x");
  });

  it("decodes a WAV with an odd-sized chunk before fmt and data", () => {
    // RIFF + LIST(3 bytes + pad) + fmt(16) + data(2 samples)
    const bytes = new Uint8Array(12 + 8 + 4 + 8 + 16 + 8 + 4);
    const v = new DataView(bytes.buffer);
    const str = (at: number, s: string) => [...s].forEach((c, i) => bytes[at + i] = c.charCodeAt(0));
    str(0, "RIFF"); v.setUint32(4, bytes.length - 8, true); str(8, "WAVE");
    str(12, "LIST"); v.setUint32(16, 3, true); bytes.set([65, 66, 67, 0], 20);
    str(24, "fmt "); v.setUint32(28, 16, true);
    v.setUint16(32, 1, true); v.setUint16(34, 1, true); v.setUint32(36, 16000, true);
    v.setUint32(40, 32000, true); v.setUint16(44, 2, true); v.setUint16(46, 16, true);
    str(48, "data"); v.setUint32(52, 4, true);
    v.setInt16(56, 1000, true); v.setInt16(58, -1000, true);
    const out = decodeWav(bytes);
    expect(out.sampleRate).toBe(16000);
    expect([...out.pcm]).toEqual([1000, -1000]);
  });

  it("joins every final STT segment instead of keeping only the last", async () => {
    const events = [
      { type: 1, alternatives: [{ text: "hel", words: [] }] },
      { type: 2, alternatives: [{ text: "hello there.", words: [{ text: "hello", startTime: 0, endTime: 0.3 }] }] },
      { type: 1, alternatives: [{ text: "how are", words: [] }] },
      { type: 2, alternatives: [{ text: "how are you?", words: [{ text: "how", startTime: 1, endTime: 1.2 }] }] },
    ];
    const deps = {
      createStt: () => ({
        stream: () => ({
          pushFrame() {}, flush() {}, endInput() {}, async close() {},
          async *[Symbol.asyncIterator]() { yield* events; },
        }),
      }),
    };
    const creds = { url: "wss://x", apiKey: "k", apiSecret: "s" };
    const out = await transcribePcm(creds, { pcm: new Int16Array(16000), sampleRate: 16000 }, deps as never);
    expect(out.text).toBe("hello there. how are you?");
    expect(out.words.map((w) => w.text)).toEqual(["hello", "how"]);
  });

  it("treats auto/system voice settings as automatic in any case", () => {
    expect(resolveLanguage("auto", "ar-EG")).toBe("ar");
    expect(resolveLanguage("AUTO", "fr")).toBe("fr");
    expect(resolveLanguage(" system ", "es")).toBe("es");
    expect(resolveLanguage("العربية", "en")).toBe("ar");
  });

  it("never returns au/sy for auto/system call-language settings", async () => {
    const db = {
      from: (table: string) => ({
        select: () => ({
          eq: () => table === "messages"
            ? { eq: () => ({ order: () => ({ limit: async () => ({ data: [] }) }) }) }
            : { maybeSingle: async () => ({ data: { language: "auto" } }) },
        }),
      }),
    };
    await expect(callLanguage(db as never, "u1", "auto")).resolves.toBe("en");
    await expect(callLanguage(db as never, "u1", "ar-EG")).resolves.toBe("ar");
  });

  it("Arabic typed messages win over garbled voice transcripts and pasted English", async () => {
    const rows = [
      { content: "hello this is garbled english transcript from wrong stt", metadata: { voiceOrigin: "call" } },
      { content: "اعمل كل حاجه وخلص الشغل ده بسرعه يا سيو", metadata: null },
      { content: "https://example.com/some/long/english/prompt/path", metadata: null },
    ];
    const db = {
      from: (table: string) => ({
        select: () => ({
          eq: () => table === "messages"
            ? { eq: () => ({ order: () => ({ limit: async () => ({ data: rows }) }) }) }
            : { maybeSingle: async () => ({ data: { language: "en" } }) },
        }),
      }),
    };
    await expect(callLanguage(db as never, "u1", "")).resolves.toBe("ar");
    await expect(callLanguage(db as never, "u1", "en-US")).resolves.toBe("ar");
  });

  it("keeps the call bubble on screen in a tiny container", () => {
    expect(clampCallPosition(500, 500, 150, 76, 120, 200)).toEqual({ x: 8, y: 76 });
  });

  it("resampler survives an invalid input rate instead of looping forever", () => {
    const r = createPcmResampler(0);
    expect(r.push(new Float32Array([0.5, -0.5])).length).toBe(2);
    expect(createPcmResampler(Number.NaN).push(new Float32Array([0])).length).toBe(1);
  });
});
