import { describe, expect, it } from "vitest";
import { normalizeSite, secureLoginRoute } from "./secureLogin";
describe("secureLoginRoute", () => {
  it("connected integration signs in directly, no box, no email re-ask", () => {
    expect(secureLoginRoute({ site: "github.com", connectedApps: ["github"] })).toBe("connected_integration");
  });
  it("linked Google signs in directly without secure box", () => {
    expect(secureLoginRoute({ site: "notion.so", supportsGoogle: true, googleLinked: true })).toBe("linked_google");
    expect(secureLoginRoute({ site: "mail.google.com", googleLinked: true })).toBe("linked_google");
  });
  it("saved vault login signs in directly", () => {
    expect(secureLoginRoute({ site: "https://www.example.com/login", savedLoginSites: ["example.com"] })).toBe("saved_vault_login");
  });
  it("otherwise opens secure box; permanent password always via box", () => {
    expect(secureLoginRoute({ site: "example.com" })).toBe("secure_box");
    expect(secureLoginRoute({ site: "example.com", googleLinked: true, supportsGoogle: true, mode: "permanent_password" })).toBe("secure_box");
  });
  it("normalizes sites", () => { expect(normalizeSite("https://www.GitHub.com/login")).toBe("github.com"); });
});
