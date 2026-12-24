import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  rows: [] as { title: string; detail: string | null; secret_ciphertext: string | null }[],
  decrypted: [] as string[],
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            limit: async () => ({ data: state.rows }),
          }),
        }),
      }),
    }),
  },
}));
vi.mock("./vaultCrypto.server", () => ({
  decryptVaultSecret: async (ciphertext: string) => {
    state.decrypted.push(ciphertext);
    return `plain:${ciphertext}`;
  },
}));

import { fillVaultField, pickVaultRow, type VaultBrowser } from "./vaultFill.server";
import { PERMANENT_PASSWORD_TITLE } from "./secureLogin";

const row = (title: string, detail = "user@example.com") => ({ title, detail, secret_ciphertext: `cipher:${title}` });

/** Fake browser: inspect_url reports `pageUrl`; fills are recorded. */
function fakeBrowser(pageUrl: string) {
  const fills: { raw: Record<string, unknown>; opts?: Record<string, unknown> }[] = [];
  const browser: VaultBrowser = {
    run: async (raw, opts) => {
      const input = raw as Record<string, unknown>;
      if (input.action === "inspect_url") return JSON.stringify({ url: pageUrl });
      fills.push({ raw: input, opts });
      return JSON.stringify({ url: pageUrl, text: "", controls: [] });
    },
  };
  return { browser, fills };
}

beforeEach(() => {
  state.rows = [];
  state.decrypted = [];
});

describe("pickVaultRow: strict domain binding to the actual page host", () => {
  it("matches the same registrable domain, exact hostname first", () => {
    const rows = [row("example.com"), row("accounts.example.com")];
    expect(pickVaultRow(rows, "accounts.example.com")?.title).toBe("accounts.example.com");
    expect(pickVaultRow(rows, "login.example.com")?.title).toBe("example.com");
    expect(pickVaultRow([row("https://www.example.com/login")], "example.com")).not.toBeNull();
  });
  it("never matches lookalikes, other TLDs, slugs or shared-hosting neighbours", () => {
    const rows = [row("example.com"), row("alice.github.io"), row("shop.co.uk"), row("github")];
    expect(pickVaultRow(rows, "evil-example.com")).toBeNull();
    expect(pickVaultRow(rows, "example.net")).toBeNull();
    expect(pickVaultRow(rows, "example.com.evil.com")).toBeNull();
    expect(pickVaultRow(rows, "bob.github.io")).toBeNull();
    expect(pickVaultRow(rows, "alice.github.io")?.title).toBe("alice.github.io");
    expect(pickVaultRow(rows, "evil.co.uk")).toBeNull();
    expect(pickVaultRow(rows, "github.com")).toBeNull();
  });
  it("the permanent password row is never picked as a site login", () => {
    expect(pickVaultRow([row(PERMANENT_PASSWORD_TITLE)], "example.com")).toBeNull();
  });
});

describe("fillVaultField", () => {
  it("fills the password for the site the browser is actually on, host-bound", async () => {
    state.rows = [row("example.com"), row("other.com")];
    const { browser, fills } = fakeBrowser("https://login.example.com/signin");
    const outcome = await fillVaultField({ userId: "u1", browser, selector: "#pw", field: "password" });
    expect(outcome).toEqual({ filled: true, field: "password", host: "login.example.com" });
    expect(fills).toHaveLength(1);
    expect(fills[0].raw).toMatchObject({ action: "fill", selector: "#pw", value: "plain:cipher:example.com", expected_host: "login.example.com" });
    expect(fills[0].opts).toMatchObject({ vaultFill: true });
    expect(state.decrypted).toEqual(["cipher:example.com"]);
  });
  it("refuses when no saved login strictly matches the actual host — nothing decrypted or filled", async () => {
    state.rows = [row("example.com")];
    const { browser, fills } = fakeBrowser("https://example.com.evil.com/signin");
    await expect(fillVaultField({ userId: "u1", browser, selector: "#pw", field: "password" }))
      .rejects.toThrow(/No saved vault login for example\.com\.evil\.com/);
    expect(fills).toHaveLength(0);
    expect(state.decrypted).toHaveLength(0);
  });
  it("username fills from the stored detail without decrypting", async () => {
    state.rows = [row("example.com", "sara@example.com")];
    const { browser, fills } = fakeBrowser("https://example.com/login");
    const outcome = await fillVaultField({ userId: "u1", browser, selector: "#user", field: "username" });
    expect(outcome.filled).toBe(true);
    expect(fills[0].raw.value).toBe("sara@example.com");
    expect(state.decrypted).toHaveLength(0);
  });
  it("refuses before navigating to a public page", async () => {
    state.rows = [row("example.com")];
    const { browser, fills } = fakeBrowser("about:blank");
    await expect(fillVaultField({ userId: "u1", browser, selector: "#pw", field: "password" }))
      .rejects.toThrow(/not on a public website page/);
    expect(fills).toHaveLength(0);
  });
  it("permanent password: needs exact-host confirmation before any decrypt/fill", async () => {
    state.rows = [row(PERMANENT_PASSWORD_TITLE)];
    const { browser, fills } = fakeBrowser("https://bank.example.org/login");
    const outcome = await fillVaultField({ userId: "u1", browser, selector: "#pw", field: "permanent_password" });
    expect(outcome).toEqual({ filled: false, needsConfirmation: { host: "bank.example.org", selector: "#pw" } });
    expect(fills).toHaveLength(0);
    expect(state.decrypted).toHaveLength(0);
  });
  it("permanent password: confirmed exact host fills host-bound; a moved page is refused", async () => {
    state.rows = [row(PERMANENT_PASSWORD_TITLE)];
    const ok = fakeBrowser("https://bank.example.org/login");
    const outcome = await fillVaultField({
      userId: "u1", browser: ok.browser, selector: "#pw", field: "permanent_password", confirmedHost: "bank.example.org",
    });
    expect(outcome).toEqual({ filled: true, field: "permanent_password", host: "bank.example.org" });
    expect(ok.fills[0].raw).toMatchObject({ expected_host: "bank.example.org" });
    expect(ok.fills[0].opts).toMatchObject({ vaultFill: true, exactHost: true });

    const moved = fakeBrowser("https://evil.example.net/login");
    await expect(fillVaultField({
      userId: "u1", browser: moved.browser, selector: "#pw", field: "permanent_password", confirmedHost: "bank.example.org",
    })).rejects.toThrow(/not the confirmed site/);
    expect(moved.fills).toHaveLength(0);
  });
  it("permanent password: a subdomain is not the confirmed host", async () => {
    state.rows = [row(PERMANENT_PASSWORD_TITLE)];
    const { browser, fills } = fakeBrowser("https://login.bank.example.org/");
    await expect(fillVaultField({
      userId: "u1", browser, selector: "#pw", field: "permanent_password", confirmedHost: "bank.example.org",
    })).rejects.toThrow(/not the confirmed site/);
    expect(fills).toHaveLength(0);
  });
});
