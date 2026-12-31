/** Archived bots carry `look.hidden: true`. Nothing is deleted, and the primary bot always stays. */
export function visibleBots<T extends { id: string; look?: unknown }>(bots: T[], primary: string | null): T[] {
  return bots.filter((b) => b.id === primary || (b.look as { hidden?: unknown } | null | undefined)?.hidden !== true);
}
