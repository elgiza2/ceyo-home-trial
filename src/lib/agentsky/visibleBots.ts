/** Archived bots carry `look.hidden`. Nothing is deleted, and the primary bot
 *  and bots used by a group always stay. */
type Bot = { id: string; name?: string | null; created_at?: string | null; look?: unknown };

// The launch QA run (26-30 Dec 2026) left a pile of throwaway bots. Hide them
// only where that pile exists (5 or more), so an ordinary user who names one
// bot "Test" keeps it. `look.hidden: false` brings any of them back.
const QA_NAME = /\b(qa|test|verify)/i;
const QA_FROM = Date.parse("2026-12-26T00:00:00Z");
const QA_TO = Date.parse("2027-02-01T00:00:00Z");
const QA_PILE = 3;

const hidden = (b: Bot) => (b.look as { hidden?: unknown } | null | undefined)?.hidden;

export function visibleBots<T extends Bot>(bots: T[], primary: string | null, inGroups: ReadonlySet<string> = new Set()): T[] {
  const qa = bots.filter((b) => {
    const at = Date.parse(b.created_at ?? "");
    return QA_NAME.test(b.name ?? "") && at >= QA_FROM && at < QA_TO;
  });
  const pile = new Set(qa.length >= QA_PILE ? qa.map((b) => b.id) : []);
  return bots.filter((b) => b.id === primary || inGroups.has(b.id) ||
    (hidden(b) !== true && !(pile.has(b.id) && hidden(b) !== false)));
}

/** QA groups from the launch run stay hidden too; real groups untouched. */
export function visibleGroups<T extends { name?: string | null; created_at?: string | null }>(groups: T[]): T[] {
  return groups.filter((g) => {
    const at = Date.parse(g.created_at ?? "");
    return !(QA_NAME.test(g.name ?? "") && at >= QA_FROM && at < QA_TO);
  });
}
