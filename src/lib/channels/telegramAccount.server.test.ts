import { describe, expect, it, vi } from "vitest";
import { ensureTelegramAccount, verifyInitData } from "./telegramAccount.server";

const enc = new TextEncoder();
async function hmacHex(key: BufferSource, data: string) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
  return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function signedInitData(authDate: number, botToken = "bot-token") {
  const params = new URLSearchParams({
    auth_date: String(authDate),
    query_id: "q1",
    user: JSON.stringify({ id: 42, first_name: "Test" }),
  });
  const check = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join("\n");
  const secret = await crypto.subtle.importKey("raw", enc.encode("WebAppData"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const secretBytes = new Uint8Array(await crypto.subtle.sign("HMAC", secret, enc.encode(botToken)));
  params.set("hash", await hmacHex(secretBytes, check));
  return params.toString();
}

describe("verifyInitData", () => {
  it("accepts a fresh, correctly signed initData", async () => {
    const initData = await signedInitData(Math.floor(Date.now() / 1000));
    await expect(verifyInitData(initData, "bot-token")).resolves.toMatchObject({ id: 42 });
  });

  it("rejects stale and future-dated initData", async () => {
    const now = Math.floor(Date.now() / 1000);
    await expect(verifyInitData(await signedInitData(now - 90_000), "bot-token")).resolves.toBeNull();
    await expect(verifyInitData(await signedInitData(now + 3600), "bot-token")).resolves.toBeNull();
  });

  it("rejects a tampered hash", async () => {
    const initData = await signedInitData(Math.floor(Date.now() / 1000));
    await expect(verifyInitData(initData.replace(/hash=[0-9a-f]+/, `hash=${"0".repeat(64)}`), "bot-token")).resolves.toBeNull();
  });
});

describe("ensureTelegramAccount", () => {
  it("finds an existing auth user beyond the first listUsers page", async () => {
    const listUsers = vi.fn(async ({ page }: { page: number }) => ({
      data: {
        users: page === 1
          ? Array.from({ length: 1000 }, (_, i) => ({ id: `u-${i}`, email: `u${i}@example.com` }))
          : [{ id: "tg-user", email: "tg42@telegram.ceyo.si" }],
      },
    }));
    const db = {
      from: (table: string) => {
        if (table === "channel_identities") {
          return {
            select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }),
            insert: () => ({ select: () => ({ single: async () => ({ data: { id: "identity-1" }, error: null }) }) }),
          };
        }
        if (table === "bots") {
          return { select: () => ({ eq: () => ({ limit: async () => ({ data: [{ id: "bot-1" }] }) }) }) };
        }
        return { upsert: async () => ({ error: null }) };
      },
      auth: {
        admin: {
          createUser: async () => ({ data: { user: null }, error: { message: "already registered" } }),
          listUsers,
        },
      },
    };
    const result = await ensureTelegramAccount(db as never, { id: 42, first_name: "Test" });
    expect(result.created).toBe(true);
    expect(listUsers).toHaveBeenCalledTimes(2);
  });
});
