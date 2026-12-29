/** Drawer drag math (menu v5, Dec 29 2026): progress 0..1 follows the
 *  finger; on release velocity wins, otherwise position with hysteresis
 *  (opening needs >42%, closing needs <58%) so a half-drag settles back
 *  to where it started instead of flipping on a coin toss. */

export function clampDrawerP(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Drawer width in px: 78% of the viewport, capped like the preview. */
export function drawerWidthPx(viewportWidth: number): number {
  return Math.min(viewportWidth * 0.78, 340);
}

/**
 * Where the drawer snaps when the finger lifts.
 * `velocity` is px/ms, positive = moving right (opening in LTR).
 */
export function drawerSnapTarget(p: number, velocity: number, startP: number): 0 | 1 {
  if (velocity > 0.35) return 1;
  if (velocity < -0.35) return 0;
  const threshold = startP > 0.5 ? 0.58 : 0.42;
  return p > threshold ? 1 : 0;
}

/** Horizontal lock: the gesture is a drawer drag, not a vertical scroll. */
export function drawerDragLocked(dx: number, dy: number): boolean {
  return Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 1.15;
}
