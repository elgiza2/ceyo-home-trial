import { describe, expect, it } from "vitest";
import { normalizeSite, registrableDomain, secureLoginRoute, siteMatches, strictDomainMatches } from "./secureLogin";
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

describe("strictDomainMatches: credential release binding", () => {
  it("subdomains of the same site match", () => {
    expect(strictDomainMatches("accounts.google.com", "google.com")).toBe(true);
    expect(strictDomainMatches("https://www.example.com/login", "login.example.com")).toBe(true);
    expect(strictDomainMatches("shop.example.co.uk", "example.co.uk")).toBe(true);
  });
  it("lookalikes, other TLDs and suffix tricks never match", () => {
    expect(strictDomainMatches("evil-example.com", "example.com")).toBe(false);
    expect(strictDomainMatches("example.net", "example.com")).toBe(false);
    expect(strictDomainMatches("example.com.evil.com", "example.com")).toBe(false);
    expect(strictDomainMatches("notexample.com", "example.com")).toBe(false);
    expect(strictDomainMatches("example.co.uk", "evil.co.uk")).toBe(false);
  });
  it("shared-hosting neighbours are different sites", () => {
    expect(strictDomainMatches("alice.github.io", "bob.github.io")).toBe(false);
    expect(strictDomainMatches("alice.github.io", "alice.github.io")).toBe(true);
    expect(strictDomainMatches("myapp.vercel.app", "other.vercel.app")).toBe(false);
    expect(strictDomainMatches("a.pages.dev", "b.pages.dev")).toBe(false);
  });
  it("bare TLDs, slugs, IPs and localhost fail closed", () => {
    for (const bad of ["com", "co.uk", "github.io", "github", "127.0.0.1", "localhost", "foo.localhost", "", "exa mple.com"]) {
      expect(registrableDomain(bad), bad).toBeNull();
      expect(strictDomainMatches(bad, "example.com"), bad).toBe(false);
    }
  });
  it("registrableDomain keeps the tenant label on multi-label suffixes", () => {
    expect(registrableDomain("www.shop.example.com.eg")).toBe("example.com.eg");
    expect(registrableDomain("a.b.example.com")).toBe("example.com");
    expect(registrableDomain("example.com.")).toBe("example.com");
  });
  it("siteMatches stays a routing hint: slugs match, dotted lookalikes do not", () => {
    expect(siteMatches("github.com", "github")).toBe(true);
    expect(siteMatches("example.com", "example.net")).toBe(false);
    expect(siteMatches("example.com", "com")).toBe(false);
    expect(siteMatches("example.com", "co.uk")).toBe(false);
  });
  it("a saved login only routes direct when it strictly matches", () => {
    expect(secureLoginRoute({ site: "login.example.com", savedLoginSites: ["example.com"] })).toBe("saved_vault_login");
    expect(secureLoginRoute({ site: "evil-example.com", savedLoginSites: ["example.com"] })).toBe("secure_box");
    expect(secureLoginRoute({ site: "bob.github.io", savedLoginSites: ["alice.github.io"] })).toBe("secure_box");
  });
});
