import { describe, expect, it } from "vitest";
vi.mock("@tanstack/react-router", () => ({ createFileRoute: () => (opts: unknown) => opts }));
import { vi } from "vitest";
import { connectedLang } from "./connected";
describe("connected callback language", () => {
  it("matches the app language passed by the connect flow", () => {
    expect(connectedLang("?app=gmail&lang=ar-eg", null, "en-US")).toBe("ar");
    expect(connectedLang("?app=gmail&lang=en", "ar-eg", "ar-EG")).toBe("en");
  });
  it("falls back to stored then browser language", () => {
    expect(connectedLang("", "ar-eg", "en-US")).toBe("ar");
    expect(connectedLang("", null, "ar-EG")).toBe("ar");
    expect(connectedLang("", null, "fr-FR")).toBe("en");
  });
});
