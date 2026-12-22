/**
 * Self-serve subscription cancellation — pure state logic.
 *
 * What "cancel" can honestly mean per provider today:
 * - google_play: Google owns renewal; the user cancels in Play. We never
 *   pretend a Ceyo button cancelled a Play subscription.
 * - web (Kashier/Dodo): a paid period is already paid for and stays active
 *   until current_period_end. Cancelling stops any saved-card automatic
 *   charge (legacy card_billing) and records cancel-at-period-end. It does
 *   not cut the paid period short and does not refund.
 * - no active subscription: nothing to cancel; say so.
 *
 * The recorded flag needs subscriptions.cancel_at_period_end /
 * cancelled_at (docs/sql/20261222-attribution-and-cancel.sql, not applied
 * live yet). Until that column exists the route reports recorded:false
 * and the UI shows the email fallback instead of claiming success.
 */

export type CancelState =
  | "no_active_subscription"
  | "play_managed"
  | "cancelled_at_period_end"
  | "auto_charge_cancelled_unrecorded"
  | "not_recorded";

export interface CancelOutcome {
  ok: boolean;
  state: CancelState;
  /** ISO end of the already-paid period, when one is active. */
  currentPeriodEnd: string | null;
  /** True when cancel-at-period-end was persisted on the subscription. */
  recorded: boolean;
  /** True when a saved-card automatic charge was switched off. */
  autoChargeCancelled: boolean;
}

export function isActivePeriod(
  currentPeriodEnd: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!currentPeriodEnd) return false;
  const end = Date.parse(currentPeriodEnd);
  return Number.isFinite(end) && end > now.getTime();
}

export function cancelOutcome(input: {
  provider: string | null | undefined;
  currentPeriodEnd: string | null | undefined;
  recorded: boolean;
  autoChargeCancelled: boolean;
  now?: Date;
}): CancelOutcome {
  const currentPeriodEnd = input.currentPeriodEnd ?? null;
  if (!isActivePeriod(currentPeriodEnd, input.now)) {
    return {
      ok: true,
      state: "no_active_subscription",
      currentPeriodEnd,
      recorded: false,
      autoChargeCancelled: input.autoChargeCancelled,
    };
  }
  if (input.provider === "google_play") {
    return {
      ok: false,
      state: "play_managed",
      currentPeriodEnd,
      recorded: false,
      autoChargeCancelled: false,
    };
  }
  if (input.recorded) {
    return {
      ok: true,
      state: "cancelled_at_period_end",
      currentPeriodEnd,
      recorded: true,
      autoChargeCancelled: input.autoChargeCancelled,
    };
  }
  if (input.autoChargeCancelled) {
    return {
      ok: true,
      state: "auto_charge_cancelled_unrecorded",
      currentPeriodEnd,
      recorded: false,
      autoChargeCancelled: true,
    };
  }
  return {
    ok: false,
    state: "not_recorded",
    currentPeriodEnd,
    recorded: false,
    autoChargeCancelled: false,
  };
}
