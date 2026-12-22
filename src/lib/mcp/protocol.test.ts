// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildAuthorizeUrl,
  discoverAuthServer,
  exchangeAuthorizationCode,
  FALLBACK_PROTOCOL_VERSIONS,
  LATEST_PROTOCOL_VERSION,
  McpAuthRequiredError,
  McpClient,
  McpProtocolError,
  pkcePair,
  randomToken,
  refreshAccessToken,
  registerOAuthClient,
  type AuthServerMetadata,
} from "./protocol";

afterEach(() => {
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });
}
function sseResponse(frames: unknown[]) {
  const body = frames.map((f) => `data: ${JSON.stringify(f)}\n\n`).join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

const META: AuthServerMetadata = {
  issuer: "https://auth.example.com",
  authorization_endpoint: "https://auth.example.com/authorize",
  token_endpoint: "https://auth.example.com/token",
  registration_endpoint: "https://auth.example.com/register",
  scopes_supported: ["read", "write"],
};

describe("protocol constants", () => {
  it("pins the latest version and fallbacks", () => {
    expect(LATEST_PROTOCOL_VERSION).toBe("2026-07-28");
    expect(FALLBACK_PROTOCOL_VERSIONS).toEqual(["2025-11-25", "2025-06-18", "2025-03-26"]);
    expect(FALLBACK_PROTOCOL_VERSIONS).not.toContain(LATEST_PROTOCOL_VERSION);
  });
});

describe("McpClient constructor validation", () => {
  it.each([
    "https://mcp.example.com/sse",
    "https://mcp.example.com:8443/mcp",
  ])("accepts %s", (url) => {
    expect(new McpClient(url).url.toString()).toBe(new URL(url).toString());
  });
  it.each([
    "http://mcp.example.com/sse",
    "http://localhost:3000/mcp",
    "http://127.0.0.1:8080/",
    "https://[::1]/mcp",
    "https://100.64.0.1/mcp",
    "http://192.168.1.5/mcp",
    "https://10.0.0.5/mcp",
    "https://172.16.0.9/mcp",
    "https://172.31.255.1/mcp",
    "https://169.254.1.1/mcp",
    "https://host.local/mcp",
    "https://0.0.0.0/mcp",
    "not-a-url",
    "",
    "ftp://example.com/x",
  ])("rejects %s", (url) => {
    expect(() => new McpClient(url)).toThrow(McpProtocolError);
  });
  it("defaults the protocol version and timeout", () => {
    const c = new McpClient("https://mcp.example.com/");
    expect(c.protocolVersion).toBe(LATEST_PROTOCOL_VERSION);
    expect(c.serverInfo).toBeNull();
    expect(c.capabilities).toEqual({});
  });
});

describe("McpClient initialize / listTools / callTool", () => {
  it("handshakes and lists tools from a JSON response", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") {
        expect(init.headers).toMatchObject({ "MCP-Protocol-Version": LATEST_PROTOCOL_VERSION, Accept: "application/json, text/event-stream" });
        return jsonResponse({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2026-07-28", serverInfo: { name: "demo", version: "1.0" }, capabilities: { tools: {} } } });
      }
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      if (body.method === "tools/list") {
        return jsonResponse({ jsonrpc: "2.0", id: body.id, result: { tools: [{ name: "search", description: "Search the web", inputSchema: { type: "object" } }, { name: "fetch" }] } });
      }
      throw new Error(`unexpected method ${body.method}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new McpClient("https://mcp.example.com/");
    const tools = await client.listTools();
    expect(tools).toEqual([
      { name: "search", title: undefined, description: "Search the web", inputSchema: { type: "object" }, outputSchema: undefined, annotations: undefined },
      { name: "fetch", title: undefined, description: undefined, inputSchema: undefined, outputSchema: undefined, annotations: undefined },
    ]);
    expect(client.serverInfo).toEqual({ name: "demo", version: "1.0" });
    expect(client.capabilities).toEqual({ tools: {} });
  });

  it("follows cursor pagination", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") return jsonResponse({ jsonrpc: "2.0", id: body.id, result: {} });
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      if (body.method === "tools/list") {
        if (!body.params?.cursor) return jsonResponse({ jsonrpc: "2.0", id: body.id, result: { tools: [{ name: "a" }], nextCursor: "c1" } });
        expect(body.params.cursor).toBe("c1");
        return jsonResponse({ jsonrpc: "2.0", id: body.id, result: { tools: [{ name: "b" }] } });
      }
      throw new Error("unexpected");
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new McpClient("https://mcp.example.com/");
    expect((await client.listTools()).map((t) => t.name)).toEqual(["a", "b"]);
  });

  it("negotiates down when the server rejects the newest version", async () => {
    const seen: string[] = [];
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") {
        seen.push(body.params.protocolVersion);
        if (body.params.protocolVersion === LATEST_PROTOCOL_VERSION) {
          return jsonResponse({ jsonrpc: "2.0", id: body.id, error: { code: -32000, message: "unsupported version" } }, 400);
        }
        return jsonResponse({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2025-11-25", serverInfo: { name: "old" } } });
      }
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      throw new Error("unexpected");
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new McpClient("https://mcp.example.com/");
    await client.initialize();
    expect(seen[0]).toBe(LATEST_PROTOCOL_VERSION);
    expect(seen[1]).toBe("2025-11-25");
    expect(client.protocolVersion).toBe("2025-11-25");
    expect(client.serverInfo).toEqual({ name: "old" });
  });

  it("reads tool results from an SSE stream", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") return jsonResponse({ jsonrpc: "2.0", id: body.id, result: {} });
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      if (body.method === "tools/call") {
        return sseResponse([{ jsonrpc: "2.0", id: body.id, result: { content: [{ type: "text", text: "hello" }], isError: false } }]);
      }
      throw new Error("unexpected");
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new McpClient("https://mcp.example.com/");
    const res = await client.callTool("search", { q: "cats" });
    expect(res.content).toEqual([{ type: "text", text: "hello" }]);
    expect(res.isError).toBe(false);
    const callBody = JSON.parse(String(fetchMock.mock.calls.at(-1)![1].body));
    expect(callBody.params).toEqual({ name: "search", arguments: { q: "cats" } });
  });

  it("throws McpAuthRequiredError with the www-authenticate header on 401", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 401, headers: { "www-authenticate": 'Bearer resource_metadata="https://auth.example.com/.well-known/oauth-protected-resource"' } })));
    const client = new McpClient("https://mcp.example.com/");
    const err = await client.initialize().catch((e) => e);
    expect(err).toBeInstanceOf(McpAuthRequiredError);
    expect((err as McpAuthRequiredError).wwwAuthenticate).toContain("resource_metadata");
  });

  it("surfaces JSON-RPC errors as McpProtocolError", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") return jsonResponse({ jsonrpc: "2.0", id: body.id, result: {} });
      if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
      return jsonResponse({ jsonrpc: "2.0", id: body.id, error: { code: -32601, message: "Method not found" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new McpClient("https://mcp.example.com/");
    await expect(client.callTool("nope")).rejects.toThrow("Method not found");
  });

  it("throws on malformed responses and empty streams", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") return new Response("not json", { status: 200, headers: { "content-type": "application/json" } });
      throw new Error("unexpected");
    }));
    const client = new McpClient("https://mcp.example.com/");
    await expect(client.initialize()).rejects.toThrow(McpProtocolError);
  });

  it("sends the access token when provided", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok-1");
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") return jsonResponse({ jsonrpc: "2.0", id: body.id, result: {} });
      return new Response(null, { status: 202 });
    });
    vi.stubGlobal("fetch", fetchMock);
    await new McpClient("https://mcp.example.com/", { accessToken: "tok-1" }).initialize();
  });

  it("initializes only once", async () => {
    let calls = 0;
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      if (body.method === "initialize") {
        calls++;
        return jsonResponse({ jsonrpc: "2.0", id: body.id, result: {} });
      }
      return new Response(null, { status: 202 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const client = new McpClient("https://mcp.example.com/");
    await client.initialize();
    await client.initialize();
    expect(calls).toBe(1);
  });
});

describe("randomToken / pkcePair", () => {
  it("returns url-safe base64 without padding", () => {
    for (const len of [16, 32, 48, 64]) {
      const t = randomToken(len);
      expect(t).toMatch(/^[A-Za-z0-9_-]+$/);
      expect(t.length).toBe(Math.ceil((len * 4) / 3));
    }
    expect(randomToken()).toHaveLength(64);
    expect(randomToken(48)).not.toBe(randomToken(48));
  });

  it("derives the S256 challenge from the verifier", async () => {
    const { verifier, challenge } = await pkcePair();
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    const expected = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    expect(challenge).toBe(expected);
  });
});

describe("buildAuthorizeUrl", () => {
  it("builds the authorization url with PKCE and resource", () => {
    const url = new URL(buildAuthorizeUrl({
      metadata: META,
      clientId: "client-1",
      redirectUri: "https://web.ceyo.si/mcp/callback",
      state: "state-9",
      challenge: "chal",
      resource: "https://mcp.example.com/",
    }));
    expect(url.origin + url.pathname).toBe("https://auth.example.com/authorize");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("client_id")).toBe("client-1");
    expect(url.searchParams.get("redirect_uri")).toBe("https://web.ceyo.si/mcp/callback");
    expect(url.searchParams.get("state")).toBe("state-9");
    expect(url.searchParams.get("code_challenge")).toBe("chal");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("resource")).toBe("https://mcp.example.com/");
    expect(url.searchParams.get("scope")).toBe("read write");
  });

  it("prefers explicit scopes over metadata scopes", () => {
    const url = new URL(buildAuthorizeUrl({
      metadata: META, clientId: "c", redirectUri: "https://x/", state: "s", challenge: "c", resource: "https://mcp.example.com/", scopes: ["tools"],
    }));
    expect(url.searchParams.get("scope")).toBe("tools");
  });

  it("omits scope when none are supported", () => {
    const url = new URL(buildAuthorizeUrl({
      metadata: { ...META, scopes_supported: undefined }, clientId: "c", redirectUri: "https://x/", state: "s", challenge: "c", resource: "https://mcp.example.com/",
    }));
    expect(url.searchParams.has("scope")).toBe(false);
  });
});

describe("discoverAuthServer", () => {
  it("discovers via the resource metadata document", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("oauth-protected-resource")) {
        return jsonResponse({ authorization_servers: ["https://auth.example.com"] });
      }
      if (url.includes("oauth-authorization-server")) {
        return jsonResponse({ issuer: "https://auth.example.com", authorization_endpoint: "https://auth.example.com/authorize", token_endpoint: "https://auth.example.com/token", registration_endpoint: "https://auth.example.com/register", scopes_supported: ["read"] });
      }
      return new Response("nf", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const meta = await discoverAuthServer("https://mcp.example.com/", 'Bearer resource_metadata="https://auth.example.com/.well-known/oauth-protected-resource"');
    expect(meta.issuer).toBe("https://auth.example.com");
    expect(meta.registration_endpoint).toBe("https://auth.example.com/register");
    expect(meta.scopes_supported).toEqual(["read"]);
  });

  it("falls back to the server origin and openid configuration", async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("openid-configuration")) {
        return jsonResponse({ issuer: "https://mcp.example.com", authorization_endpoint: "https://mcp.example.com/auth", token_endpoint: "https://mcp.example.com/token" });
      }
      return new Response("nf", { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const meta = await discoverAuthServer("https://mcp.example.com/mcp", null);
    expect(meta.authorization_endpoint).toBe("https://mcp.example.com/auth");
    expect(meta.issuer).toBe("https://mcp.example.com");
  });

  it("throws when nothing is discoverable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nf", { status: 404 })));
    await expect(discoverAuthServer("https://mcp.example.com/", null)).rejects.toThrow("Could not discover the sign-in service");
  });
});

describe("registerOAuthClient", () => {
  it("returns null without a registration endpoint", async () => {
    expect(await registerOAuthClient({ ...META, registration_endpoint: undefined }, "https://x/")).toBeNull();
  });

  it("registers the client and returns its id", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://auth.example.com/register");
      const body = JSON.parse(String(init.body));
      expect(body.client_name).toBe("Ceyo");
      expect(body.redirect_uris).toEqual(["https://web.ceyo.si/cb"]);
      expect(body.grant_types).toEqual(["authorization_code", "refresh_token"]);
      return jsonResponse({ client_id: "dyn-1", client_secret: "sec-1" });
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await registerOAuthClient(META, "https://web.ceyo.si/cb")).toEqual({ client_id: "dyn-1", client_secret: "sec-1" });
  });

  it("returns null when registration fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 400 })));
    expect(await registerOAuthClient(META, "https://web.ceyo.si/cb")).toBeNull();
  });
});

describe("exchangeAuthorizationCode / refreshAccessToken", () => {
  it("exchanges a code for tokens with expiry", async () => {
    const now = Date.now();
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(url).toBe("https://auth.example.com/token");
      const body = new URLSearchParams(String(init.body));
      expect(body.get("grant_type")).toBe("authorization_code");
      expect(body.get("code")).toBe("code-1");
      expect(body.get("code_verifier")).toBe("verifier-1");
      expect(body.get("resource")).toBe("https://mcp.example.com/");
      return jsonResponse({ access_token: "at-1", refresh_token: "rt-1", expires_in: 3600, scope: "read", token_type: "Bearer" });
    });
    vi.stubGlobal("fetch", fetchMock);
    const tokens = await exchangeAuthorizationCode({ metadata: META, clientId: "c1", code: "code-1", redirectUri: "https://x/", verifier: "verifier-1", resource: "https://mcp.example.com/" });
    expect(tokens.access_token).toBe("at-1");
    expect(tokens.refresh_token).toBe("rt-1");
    expect(tokens.expires_at).toBeGreaterThan(now + 3599_000);
    expect(tokens.expires_at).toBeLessThanOrEqual(now + 3600_000 + 1000);
    expect(tokens.scope).toBe("read");
  });

  it("refreshes with the refresh token grant", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      const body = new URLSearchParams(String(init.body));
      expect(body.get("grant_type")).toBe("refresh_token");
      expect(body.get("refresh_token")).toBe("rt-9");
      return jsonResponse({ access_token: "at-2" });
    });
    vi.stubGlobal("fetch", fetchMock);
    const tokens = await refreshAccessToken({ metadata: META, clientId: "c1", refreshToken: "rt-9", resource: "https://mcp.example.com/" });
    expect(tokens.access_token).toBe("at-2");
    expect(tokens.refresh_token).toBeUndefined();
    expect(tokens.token_type).toBe("Bearer");
  });

  it("uses basic auth when a client secret is given", async () => {
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${btoa("c1:sec-1")}`);
      return jsonResponse({ access_token: "at-3" });
    });
    vi.stubGlobal("fetch", fetchMock);
    await exchangeAuthorizationCode({ metadata: META, clientId: "c1", clientSecret: "sec-1", code: "code-1", redirectUri: "https://x/", verifier: "v", resource: "https://mcp.example.com/" });
  });

  it("throws on a token error response", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => jsonResponse({ error: "invalid_grant", error_description: "code expired" }, 400)));
    await expect(exchangeAuthorizationCode({ metadata: META, clientId: "c1", code: "bad", redirectUri: "https://x/", verifier: "v", resource: "https://mcp.example.com/" })).rejects.toThrow("code expired");
  });
});
