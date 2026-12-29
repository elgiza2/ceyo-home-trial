// @vitest-environment node
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { DecompressionStream as NodeDecompressionStream } from "node:stream/web";
(globalThis as any).DecompressionStream = NodeDecompressionStream;
import { signupPathFromSearch, plansPathFromSearch, normalizeInterval } from "../welcomeGate";
import { extractPdfTextAsync } from "./pdfText";
const read = (p: string) => readFileSync(p, "utf8");
describe("P11", () => {
  it("annual interval survives auth hop as yearly", () => {
    expect(normalizeInterval("annual")).toBe("yearly");
    expect(signupPathFromSearch("?plan=pro&interval=annual")).toContain("interval=yearly");
    expect(signupPathFromSearch("?plan=pro&interval=annual")).toContain(encodeURIComponent("/settings/plans?plan=pro&interval=yearly"));
    expect(plansPathFromSearch("?plan=ultra&interval=annual")).toBe("/settings/plans?plan=ultra&interval=yearly");
    expect(read("src/components/landing/buildLanding.ts")).toContain("interval=yearly");
  });
  it("subscriptions platform redirect + public path", () => {
    expect(read("vercel.json")).toContain('"/subscriptions"');
    expect(read("src/config/domains.ts")).toContain("subscriptions|");
    expect(read("src/routes/subscriptions.tsx")).toContain("/pricing");
  });
  it("compressed PDF text extracted locally, no 502 path", async () => {
    const content = "BT (CEYO P11 PDF PHRASE BLUE PYRAMID) Tj ET";
    const stream = deflateSync(Buffer.from(content));
    const pdf = Buffer.concat([Buffer.from("%PDF-1.4\n1 0 obj<</Length 99/Filter/FlateDecode>>stream\n"), stream, Buffer.from("\nendstream endobj %%EOF")]);
    expect(await extractPdfTextAsync(new Uint8Array(pdf))).toContain("BLUE PYRAMID");
    const route = read("src/routes/api/parse-document.ts");
    expect(route).toContain("extractPdfTextAsync");
    expect(route).not.toContain("502");
    expect(route).toContain("422");
  });
  it("font CSP allows data/blob fonts both layers", () => {
    expect(read("src/server.ts")).toContain("font-src 'self' data: blob:");
    expect(read("vercel.json")).toContain("font-src 'self' data: blob:");
  });
  it("anti-hallucination doc instruction", () => {
    expect(read("src/pages/agent/hub/HubChat.tsx")).toContain("never guess from earlier messages");
  });
});
