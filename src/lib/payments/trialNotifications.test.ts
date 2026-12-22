import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, any>;
const state = vi.hoisted(() => ({
  subscriptions: [] as Row[],
  notifications: new Set<string>(),
  profilePlan: "plus",
  selectError: null as Row | null,
}));
const sendEmail = vi.hoisted(() => vi.fn());
const sendPush = vi.hoisted(() => vi.fn());

function builder(table: string) {
  const filters: Array<[string, any]> = [];
  const ltes: Array<[string, any]> = [];
  let op = "select";
  let patch: Row = {};
  const matches = (row: Row) => filters.every(([k, v]) => row[k] === v) && ltes.every(([k, v]) => String(row[k]) <= String(v));
  const run = async (): Promise<Row> => {
    if (table === "subscriptions" && op === "select") {
      if (state.selectError) return { data: null, error: state.selectError };
      return { data: state.subscriptions.filter(matches), error: null };
    }
    if (table === "subscriptions" && op === "update") {
      const hit = state.subscriptions.filter(matches);
      hit.forEach((r) => Object.assign(r, patch));
      return { data: hit.map((r) => ({ user_id: r.user_id })), error: null };
    }
    if (table === "profiles" && op === "select") return { data: { display_name: "Alex", language: "en" }, error: null };
    if (table === "profiles" && op === "update") {
      if (filters.every(([k, v]) => (k === "plan" ? state.profilePlan === v : true))) state.profilePlan = patch.plan;
      return { data: null, error: null };
    }
    if (table === "user_settings") return { data: { language: "en" }, error: null };
    if (table === "trial_notifications" && op === "insert") {
      const key = `${patch.user_id}:${patch.kind}`;
      if (state.notifications.has(key)) return { data: null, error: { code: "23505", message: "duplicate" } };
      state.notifications.add(key);
      return { data: null, error: null };
    }
    if (table === "trial_notifications" && op === "delete") {
      const user = filters.find(([k]) => k === "user_id")?.[1];
      const kind = filters.find(([k]) => k === "kind")?.[1];
      state.notifications.delete(`${user}:${kind}`);
      return { data: null, error: null };
    }
    return { data: null, error: null };
  };
  const b: any = {
    select: () => b,
    eq: (k: string, v: any) => { filters.push([k, v]); return b; },
    lte: (k: string, v: any) => { ltes.push([k, v]); return b; },
    order: () => b,
    limit: () => run(),
    maybeSingle: () => run(),
    update: (p: Row) => { op = "update"; patch = p; return b; },
    insert: (p: Row) => { op = "insert"; patch = p; return run(); },
    delete: () => { op = "delete"; return b; },
    then: (resolve: any, reject: any) => run().then(resolve, reject),
  };
  return b;
}

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => builder(table),
    auth: { admin: { getUserById: vi.fn(async () => ({ data: { user: { email: "alex@example.com" } } })) } },
  },
}));
vi.mock("@/lib/email-templates/send-email", () => ({ sendTemplateEmail: sendEmail }));
vi.mock("@/lib/ceyo/phonePush.server", () => ({ sendPhonePush: sendPush }));

import { runTrialNotifications, trialNotificationDue, trialPushText } from "./trialNotifications.server";

const START = "2026-12-11T00:00:00.000Z";
const END = "2026-12-18T00:00:00.000Z";
const at = (iso: string) => new Date(iso);

describe("trial notification windows", () => {
  it("day 2 is age 24–48 hours", () => {
    expect(trialNotificationDue(START, END, at("2026-12-11T23:59:00Z"))).toBeNull();
    expect(trialNotificationDue(START, END, at("2026-12-12T00:00:00Z"))).toBe("day2");
    expect(trialNotificationDue(START, END, at("2026-12-12T23:59:00Z"))).toBe("day2");
    expect(trialNotificationDue(START, END, at("2026-12-13T00:00:00Z"))).toBeNull();
  });
  it("expiry warning is the last 24 hours, never after expiry", () => {
    expect(trialNotificationDue(START, END, at("2026-12-16T23:59:00Z"))).toBeNull();
    expect(trialNotificationDue(START, END, at("2026-12-17T00:00:00Z"))).toBe("expiry24h");
    expect(trialNotificationDue(START, END, at("2026-12-18T00:00:00Z"))).toBeNull();
  });
  it("copy advertises the existing 50% offer in both languages", () => {
    // No billing country in a push: never quote an amount by language
    // (Egypt pays EGP 175, abroad half the converted USD price in EGP).
    expect(trialPushText("day2", false)).toContain("50% off");
    expect(trialPushText("day2", false)).not.toContain("$10");
    expect(trialPushText("day2", true)).not.toContain("175");
    expect(trialPushText("expiry24h", true)).toContain("٥٠٪");
  });
});

describe("runTrialNotifications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.subscriptions = [{ user_id: "user-1", status: "trialing", provider: "trial", plan: "plus", created_at: START, current_period_end: END }];
    state.notifications = new Set();
    state.profilePlan = "plus";
    state.selectError = null;
    sendEmail.mockResolvedValue({ sent: true });
    sendPush.mockResolvedValue(1);
  });

  it("sends the day-2 email and push once, then dedupes by claim", async () => {
    const now = at("2026-12-12T06:00:00Z");
    expect(await runTrialNotifications("https://web.ceyo.si", now)).toMatchObject({ checked: 1, day2: 1, failed: 0 });
    expect(sendEmail).toHaveBeenCalledWith("trial_day2", "alex@example.com", expect.objectContaining({ idempotencyKey: "trial-day2-user-1" }));
    expect(sendPush).toHaveBeenCalledWith("user-1", expect.objectContaining({ path: "/settings/plans" }));
    expect(await runTrialNotifications("https://web.ceyo.si", now)).toMatchObject({ day2: 0, failed: 0 });
    expect(sendEmail).toHaveBeenCalledTimes(1);
  });

  it("sends the 24-hour warning in the last day", async () => {
    expect(await runTrialNotifications("https://web.ceyo.si", at("2026-12-17T12:00:00Z"))).toMatchObject({ expiry24h: 1 });
    expect(sendEmail).toHaveBeenCalledWith("trial_expiry_24h", "alex@example.com", expect.anything());
  });

  it("expires a finished trial back to free and sends nothing", async () => {
    expect(await runTrialNotifications("https://web.ceyo.si", at("2026-12-18T01:00:00Z"))).toMatchObject({ expired: 1, day2: 0, expiry24h: 0 });
    expect(state.subscriptions[0].status).toBe("cancelled");
    expect(state.profilePlan).toBe("free");
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("releases the claim when delivery fails so the next tick retries", async () => {
    sendEmail.mockRejectedValueOnce(new Error("smtp down"));
    sendPush.mockResolvedValueOnce(0);
    const now = at("2026-12-12T06:00:00Z");
    expect(await runTrialNotifications("https://web.ceyo.si", now)).toMatchObject({ day2: 0, failed: 1 });
    expect(state.notifications.size).toBe(0);
    expect(await runTrialNotifications("https://web.ceyo.si", now)).toMatchObject({ day2: 1, failed: 0 });
  });

  it("skips quietly until the Lovable trial schema is applied", async () => {
    state.selectError = { code: "42703", message: "column subscriptions.status does not exist" };
    expect(await runTrialNotifications("https://web.ceyo.si", at("2026-12-12T06:00:00Z"))).toMatchObject({ skipped: true, checked: 0 });
    expect(sendEmail).not.toHaveBeenCalled();
  });
});
