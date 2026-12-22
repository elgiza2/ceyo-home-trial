import { describe, expect, it } from "vitest";
import { cancelOutcome, isActivePeriod } from "./cancelSubscription";

const now = new Date("2026-12-22T12:00:00Z");
const future = "2027-01-22T12:00:00Z";
const past = "2026-11-22T12:00:00Z";

describe("cancelOutcome", () => {
  it("no active period means nothing to cancel", () => {
    expect(cancelOutcome({ provider: "kashier", currentPeriodEnd: past, recorded: false, autoChargeCancelled: false, now }).state)
      .toBe("no_active_subscription");
    expect(cancelOutcome({ provider: null, currentPeriodEnd: null, recorded: false, autoChargeCancelled: false, now }).ok)
      .toBe(true);
    expect(isActivePeriod(future, now)).toBe(true);
    expect(isActivePeriod("not-a-date", now)).toBe(false);
  });

  it("Play subscriptions are never claimed cancelled by Ceyo", () => {
    const out = cancelOutcome({ provider: "google_play", currentPeriodEnd: future, recorded: true, autoChargeCancelled: true, now });
    expect(out.state).toBe("play_managed");
    expect(out.ok).toBe(false);
    expect(out.recorded).toBe(false);
  });

  it("web cancel records at period end and keeps the paid period", () => {
    const out = cancelOutcome({ provider: "kashier", currentPeriodEnd: future, recorded: true, autoChargeCancelled: true, now });
    expect(out).toMatchObject({ ok: true, state: "cancelled_at_period_end", currentPeriodEnd: future, recorded: true });
  });

  it("unrecorded states stay honest instead of claiming success", () => {
    expect(cancelOutcome({ provider: "kashier", currentPeriodEnd: future, recorded: false, autoChargeCancelled: true, now }).state)
      .toBe("auto_charge_cancelled_unrecorded");
    const out = cancelOutcome({ provider: "kashier", currentPeriodEnd: future, recorded: false, autoChargeCancelled: false, now });
    expect(out.state).toBe("not_recorded");
    expect(out.ok).toBe(false);
  });
});
