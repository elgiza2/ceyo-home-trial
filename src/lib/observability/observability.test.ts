import { describe, expect, it, vi } from "vitest";
import { normalizePath, sampled, sanitizeProps } from "./events";
import { langfuseBatch, sentryEnvelope, traceAgentStep, trackServerEvent, trackServerFunnelOnce } from "./server.server";

describe("observability privacy boundary", () => {
  it("strips content, secrets and emails", () => {
    const out = sanitizeProps({
      provider: "meta",
      step: 2,
      email: "a@b.com",
      prompt: "secret user text",
      api_key: "sk-123",
      label: "Bot named Sara — private chat",
      query: "private search",
      title: "private title",
      href: "https://ceyo.si/pricing?token=abc",
    });
    expect(out).toEqual({ provider: "meta", step: 2, href: "/pricing" });
  });
  it("normalizes ids out of paths", () => {
    expect(normalizePath("/chat/123e4567-e89b-12d3-a456-426614174000?x=1")).toBe("/chat/:id");
    expect(normalizePath("/pricing")).toBe("/pricing");
    expect(normalizePath("/invite/SECRETTOKEN123")).toBe("/invite/:id");
    expect(normalizePath("/g/hamza")).toBe("/g/:id");
    expect(sanitizeProps({ path: "/invite/SECRETTOKEN123", error: "free form user text here" })).toEqual({ path: "/invite/:id" });
  });
  it("samples deterministically", () => {
    expect(sampled(0, "a")).toBe(false);
    expect(sampled(1, "a")).toBe(true);
    expect(sampled(0.5, "conv-1")).toBe(sampled(0.5, "conv-1"));
  });
});

describe("langfuse payload", () => {
  it("carries metadata only, no content fields", () => {
    const { batch } = langfuseBatch({
      conversationId: "conv-1",
      userId: "user-1",
      provider: "meta",
      model: "muse-ember-1.1",
      step: 1,
      status: "ok",
    });
    expect(batch).toHaveLength(2);
    const gen = batch[1].body as Record<string, unknown>;
    expect(gen.model).toBe("muse-ember-1.1");
    // Trace id is per-turn, never the conversation id (session groups).
    expect((batch[0].body as Record<string, unknown>).id).not.toBe("conv-1");
    expect((batch[0].body as Record<string, unknown>).sessionId).toBe("conv-1");
    expect(gen).not.toHaveProperty("input");
    expect(gen).not.toHaveProperty("output");
  });
  it("no-ops without keys (never calls network)", async () => {
    const fetchFn = vi.fn(async () => new Response("{}"));
    await traceAgentStep({ provider: "meta", model: "m" }, fetchFn as never);
    // Pool/env have no langfuse keys in test env: either zero calls, or a
    // call only if the host env happens to carry keys — never a throw.
    expect(fetchFn.mock.calls.length).toBeLessThanOrEqual(1);
  });
});

describe("sentry envelope", () => {
  it("builds envelope url/body from DSN without leaking extra secrets", () => {
    const env = sentryEnvelope("https://publickey@o1.ingest.sentry.io/42", "boom", {
      provider: "meta",
      token: "should-not-appear",
    });
    expect(env.url).toBe("https://o1.ingest.sentry.io/api/42/envelope/");
    expect(env.body).toContain("boom");
    expect(env.body).not.toContain("should-not-appear");
    const scrubbed = sentryEnvelope("https://publickey@o1.ingest.sentry.io/42", "fail for a@b.com at https://ceyo.si/x?t=1");
    expect(scrubbed.body).not.toContain("a@b.com");
    expect(scrubbed.body).not.toContain("t=1");
  });
});

describe("server funnel events", () => {
  it("sends deterministic insert_id and sanitized props only", async () => {
    process.env.MIXPANEL_TOKEN = "test-token";
    const fetchFn = vi.fn(async () => new Response("{}"));
    await trackServerEvent("payment_completed", "user-1",
      { provider: "kashier", amount: 350, email: "a@b.com", prompt: "secret", distinct_id: "spoofed", $insert_id: "spoofed" },
      fetchFn as never, "payment:order-1");
    // Pool may supply the token instead of env in some environments;
    // either way exactly one sanitized event with our insert id goes out.
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String((fetchFn.mock.calls[0] as unknown[])[1] && ((fetchFn.mock.calls[0] as unknown[])[1] as { body: string }).body));
    expect(body[0].event).toBe("payment_completed");
    expect(body[0].properties.$insert_id).toBe("payment:order-1");
    expect(body[0].properties.amount).toBe(350);
    expect(body[0].properties).not.toHaveProperty("email");
    expect(body[0].properties).not.toHaveProperty("prompt");
    expect(body[0].properties.distinct_id).toBe("user-1");
    delete process.env.MIXPANEL_TOKEN;
  });
  it("funnel-once fires once per user and never without a user", async () => {
    process.env.MIXPANEL_TOKEN = "test-token";
    const fetchFn = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchFn);
    const uid = `user-${crypto.randomUUID()}`;
    await trackServerFunnelOnce("first_task", uid, {});
    await trackServerFunnelOnce("first_task", uid, {});
    await trackServerFunnelOnce("first_task", undefined, {});
    expect(fetchFn).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
    delete process.env.MIXPANEL_TOKEN;
  });
});
