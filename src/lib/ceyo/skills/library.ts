/**
 * The full skill library the agent searches: the generated catalogue
 * (index.ts, 353 imported playbooks — never hand-edit it) merged with
 * Ceyo's own original playbooks (ceyoPlaybooks.ts + content-ceyo/).
 * find_skills / load_skill go through here so both sets are searchable
 * and loadable, and regenerating index.ts cannot drop the Ceyo set.
 */
import { searchCatalog } from "../toolCatalog";
import { CEYO_PLAYBOOKS, type CeyoPlaybookEntry } from "./ceyoPlaybooks";
import { SKILL_CATALOG, SKILL_COUNT, type SkillEntry } from "./index";

export type LibrarySkillEntry = SkillEntry | CeyoPlaybookEntry;

export const CEYO_PLAYBOOK_COUNT = CEYO_PLAYBOOKS.length;
export const LIBRARY_SKILL_COUNT = SKILL_COUNT + CEYO_PLAYBOOK_COUNT;
export const LIBRARY_CATALOG: LibrarySkillEntry[] = [...CEYO_PLAYBOOKS, ...SKILL_CATALOG];

/** Find playbooks (Ceyo originals + imported) matching a task, best first. */
export function searchLibrarySkills(query: string, limit = 5): LibrarySkillEntry[] {
  return searchCatalog(LIBRARY_CATALOG, query, limit) as LibrarySkillEntry[];
}

/** Catalogue entry for one skill id across both sets, or undefined. */
export function getLibrarySkill(id: string): LibrarySkillEntry | undefined {
  const key = id.trim().toLowerCase();
  return LIBRARY_CATALOG.find((s) => s.id === key);
}
