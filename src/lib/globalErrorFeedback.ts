/** @doc Decide whether an unhandled error/rejection should reach the user.
 *  A button handler that throws must never fail silently: spaBoot shows a
 *  throttled toast for these, while known browser noise, deliberate aborts
 *  and chunk-load failures (which self-heal by reload) stay quiet. */
import { friendlyUserMessage } from "@/lib/errors";

const NOISE = /ResizeObserver loop|Script error\.?$|abort|cancelled|canceled|user.*cancel/i;

export function globalErrorMessage(error: unknown): string | null {
  if (error == null) return null;
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  if (!raw.trim() || NOISE.test(raw)) return null;
  return friendlyUserMessage(error);
}

let lastShownAt = Number.NEGATIVE_INFINITY;
let lastMessage = "";
/** Throttle bursts (one broken poll must not stack toasts) and dedupe repeats. */
export function shouldShowGlobalError(message: string, now = Date.now()): boolean {
  if (message === lastMessage && now - lastShownAt < 10_000) return false;
  if (now - lastShownAt < 3_000) return false;
  lastShownAt = now;
  lastMessage = message;
  return true;
}

export function resetGlobalErrorFeedbackForTests() {
  lastShownAt = Number.NEGATIVE_INFINITY;
  lastMessage = "";
}
