// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const joseMocks = vi.hoisted(() => ({
  decode: vi.fn((token: string) => {
    const [, payload] = token.split(".");
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  }),
  verify: vi.fn(async () => ({ payload: { sub: "user_1", email: "Owner@Example.com" } })),
}));
vi.mock("jose", () => ({
  createRemoteJWKSet: vi.fn(() => "jwks"),
  decodeJwt: joseMocks.decode,
  jwtVerify: joseMocks.verify,
}));

const supabaseMocks = vi.hoisted(() => ({
  generateLink: vi.fn(),
  createUser: vi.fn(),
  upsert: vi.fn(),
  fromResult: vi.fn(),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { admin: { generateLink: supabaseMocks.generateLink, createUser: supabaseMocks.createUser } },
    from: () => ({ upsert: supabaseMocks.upsert, ...supabaseMocks.fromResult() }),
  }),
}));

import { handleClerk } from "./bridgeCore";

const savedEnv: Record<string, string | undefined> = {};
beforeEach(() => {
  vi.clearAllMocks();
  for (const k of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY"]) {
    savedEnv[k] = process.env[k];
  }
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "service-key";
  process.env.CLERK_SECRET_KEY = "sk_test_123";
  process.env.CLERK_PUBLISHABLE_KEY = `pk_test_${Buffer.from("clerk.example.com$").toString("base64")}`;
  supabaseMocks.generateLink.mockResolvedValue({ data: { properties: { hashed_token: "hash-1" }, user: { id: "u-1" } }, error: null });
  supabaseMocks.upsert.mockResolvedValue({ error: null });
  supabaseMocks.fromResult.mockReturnValue({});
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ email_addresses: [{ id: "e1", email_address: "Owner@Example.com", verification: { status: "verified" } }], primary_email_address_id: "e1" }), { status: 200 })));
});

afterEach(() => {
  vi.unstubAllGlobals();
  for (const [k, v] of Object.entries(savedEnv)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
});

const tokenFor = (claims: Record<string, unknown>) =>
  `e.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.sig`;

describe("handleClerk validation", () => {
  it("rejects a missing action", async () => {
    expect(await handleClerk(null)).toEqual({ status: 400, body: { ok: false, error: "Missing action" } });
    expect(await handleClerk({} as never)).toEqual({ status: 400, body: { ok: false, error: "Missing action" } });
  });

  it("rejects unknown actions", async () => {
    const res = await handleClerk({ action: "explode", clerk_token: tokenFor({ iss: "https://clerk.example.com" }) } as never);
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Unknown action");
  });

  it("returns 500 when the server is misconfigured", async () => {
    delete process.env.SUPABASE_URL;
    const res = await handleClerk({ action: "bridge_session", clerk_token: tokenFor({ iss: "https://clerk.example.com" }) });
    expect(res).toEqual({ status: 500, body: { ok: false, error: "Server misconfigured" } });
  });

  it("requires a sign-in token", async () => {
    expect(await handleClerk({ action: "bridge_session" })).toEqual({ status: 400, body: { ok: false, error: "Missing sign-in token" } });
  });

  it("rejects an untrusted issuer", async () => {
    const res = await handleClerk({ action: "bridge_session", clerk_token: tokenFor({ iss: "https://evil.example.com" }) });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Untrusted sign-in token");
  });

  it("rejects a token without a subject", async () => {
    joseMocks.verify.mockResolvedValueOnce({ payload: {} });
    const res = await handleClerk({ action: "bridge_session", clerk_token: tokenFor({ iss: "https://clerk.example.com" }) });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Invalid sign-in token");
  });
});

describe("handleClerk bridge_session", () => {
  const token = tokenFor({ iss: "https://clerk.example.com" });

  it("mints a one-time link and records the Clerk link", async () => {
    const res = await handleClerk({ action: "bridge_session", clerk_token: token });
    expect(res).toEqual({ status: 200, body: { ok: true, email: "owner@example.com", token_hash: "hash-1" } });
    expect(supabaseMocks.generateLink).toHaveBeenCalledWith({ type: "magiclink", email: "owner@example.com" });
    expect(supabaseMocks.upsert).toHaveBeenCalledWith(
      { user_id: "u-1", clerk_user_id: "user_1", email: "owner@example.com" },
      { onConflict: "clerk_user_id" },
    );
  });

  it("creates the app account when the first link fails", async () => {
    supabaseMocks.generateLink
      .mockResolvedValueOnce({ data: null, error: { message: "no such user" } })
      .mockResolvedValueOnce({ data: { properties: { hashed_token: "hash-2" }, user: { id: "u-2" } }, error: null });
    supabaseMocks.createUser.mockResolvedValue({ error: null });
    const res = await handleClerk({ action: "bridge_session", clerk_token: token });
    expect(res.status).toBe(200);
    expect(res.body.token_hash).toBe("hash-2");
    expect(supabaseMocks.createUser).toHaveBeenCalledWith({ email: "owner@example.com", email_confirm: true });
  });

  it("fails when the link cannot be minted", async () => {
    supabaseMocks.generateLink.mockResolvedValue({ data: null, error: { message: "db down" } });
    const res = await handleClerk({ action: "bridge_session", clerk_token: token });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("db down");
  });

  it("resolves the primary email from Clerk when the token has none", async () => {
    joseMocks.verify.mockResolvedValueOnce({ payload: { sub: "user_1" } });
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValueOnce(new Response(JSON.stringify({
      email_addresses: [
        { id: "e1", email_address: "Second@Example.com", verification: { status: "verified" } },
        { id: "e2", email_address: "First@Example.com", verification: { status: "unverified" } },
      ],
      primary_email_address_id: "e2",
    }), { status: 200 }));
    const res = await handleClerk({ action: "bridge_session", clerk_token: token });
    expect(res.status).toBe(200);
    expect(res.body.email).toBe("second@example.com"); // unverified primary is never trusted
  });

  it("fails when the Clerk account has no email", async () => {
    joseMocks.verify.mockResolvedValueOnce({ payload: { sub: "user_1" } });
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ email_addresses: [] }), { status: 200 }));
    const res = await handleClerk({ action: "bridge_session", clerk_token: token });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("This account has no email address");
  });
});

describe("handleClerk list_integrations", () => {
  const token = tokenFor({ iss: "https://clerk.example.com" });

  it("maps external accounts to provider/label/scopes", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({
      external_accounts: [
        { provider: "oauth_google", email_address: "a@example.com", approved_scopes: "read write" },
        { provider: "oauth_github", username: "octo" },
        { provider: "oauth_slack", email_address: null, username: null, approved_scopes: "" },
      ],
    }), { status: 200 }));
    const res = await handleClerk({ action: "list_integrations", clerk_token: token });
    expect(res.status).toBe(200);
    expect(res.body.accounts).toEqual([
      { provider: "google", label: "a@example.com", approved_scopes: ["read", "write"] },
      { provider: "github", label: "octo", approved_scopes: [] },
      { provider: "slack", label: null, approved_scopes: [""] },
    ]);
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.clerk.com/v1/users/user_1");
  });

  it("fails when Clerk is not configured", async () => {
    delete process.env.CLERK_SECRET_KEY;
    const res = await handleClerk({ action: "list_integrations", clerk_token: token });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("Sign-in service is not configured yet");
  });

  it("surfaces Clerk API errors", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify({ errors: [{ message: "user gone" }] }), { status: 404 }));
    const res = await handleClerk({ action: "list_integrations", clerk_token: token });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("user gone");
  });
});

describe("handleClerk integration_token", () => {
  const token = tokenFor({ iss: "https://clerk.example.com" });

  it("requires a provider", async () => {
    const res = await handleClerk({ action: "integration_token", clerk_token: token });
    expect(res).toEqual({ status: 400, body: { ok: false, error: "Provider is required" } });
  });

  it("confirms a connected provider without exposing the token", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify([{ token: "secret-token", scopes: ["read", "write"] }]), { status: 200 }));
    const res = await handleClerk({ action: "integration_token", clerk_token: token, provider: "oauth_google" });
    expect(res).toEqual({ status: 200, body: { ok: true, connected: true, scopes: ["read", "write"] } });
    expect(JSON.stringify(res.body)).not.toContain("secret-token");
    expect(vi.mocked(fetch).mock.calls[0][0]).toBe("https://api.clerk.com/v1/users/user_1/oauth_access_tokens/oauth_google");
  });

  it("reports disconnected when no token is stored", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response(JSON.stringify([]), { status: 200 }));
    const res = await handleClerk({ action: "integration_token", clerk_token: token, provider: "github" });
    expect(res).toEqual({ status: 200, body: { ok: true, connected: false, scopes: [] } });
  });
});
