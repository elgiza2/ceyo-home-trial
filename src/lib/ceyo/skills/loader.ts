import { getLibrarySkill, type LibrarySkillEntry } from "./library";

/**
 * Lazy playbook loader: each skill's full text is its own chunk, loaded only
 * when the agent calls load_skill for that id — the same pattern as the
 * bundled i18n dictionaries. Nothing here is imported by the chat UI; only
 * the agent loop (server) uses it, so the playbook text never reaches the
 * browser bundle. Two content folders: content/ (generated imports, rewritten
 * by generate.py) and content-ceyo/ (Ceyo's own originals, never generated).
 */
// The LiveKit worker runs this graph under plain bun, where Vite's
// import.meta.glob does not exist — calling it crashed every voice turn
// into the fallback LLM. No glob = no playbooks in the worker (fine).
// Live Dec 15: load_skill failed for EVERY id in production
// (flight-booking, web_seo) while find_skills worked. The old guard
// `typeof import.meta.glob === "function"` is the bug: Vite transforms
// import.meta.glob(...) CALLS at build time but leaves a bare
// `typeof import.meta.glob` reference untouched, so in the built server
// bundle it is undefined and LOADERS was always {}. Call it inside
// try/catch instead: Vite replaces the calls with the chunk map, bun
// throws on the missing function and lands in the catch.
const LOADERS: Record<string, () => Promise<{ default: string }>> = (() => {
  try {
    return {
      ...import.meta.glob<{ default: string }>("./content/*.md", { query: "?raw", import: "default" }),
      ...import.meta.glob<{ default: string }>("./content-ceyo/*.md", { query: "?raw", import: "default" }),
    };
  } catch {
    return {};
  }
})();

/** Full playbook text for one skill id, or null when the id is not in the library. */
export async function loadSkillContent(id: string): Promise<string | null> {
  const entry = getLibrarySkill(id);
  if (!entry) return null;
  const load = LOADERS[`./content/${entry.file}`] ?? LOADERS[`./content-ceyo/${entry.file}`];
  if (!load) return null;
  try {
    const mod = await load();
    // With `import: "default"` the loader resolves to the raw string itself;
    // without it, it resolves to a module with a .default string. Accept both.
    const text = typeof mod === "string" ? mod : (mod as { default?: unknown } | null)?.default;
    return typeof text === "string" && text.length > 0 ? text : null;
  } catch {
    return null;
  }
}

/** One load_skill page: 15k chars, the most a single tool result should add. */
export const SKILL_CHUNK_CHARS = 15_000;

export interface SkillChunk {
  text: string;
  offset: number;
  /** Offset for the next load_skill call, or null when this page ends the playbook. */
  nextOffset: number | null;
  totalChars: number;
}

/**
 * One page of a playbook. 31 of the 373 playbooks exceed one page (the
 * longest is ~115k chars); truncating them silently dropped every step
 * past 15k. Pages break at a line boundary near the limit when one exists,
 * and nextOffset lets the model page through the rest. Concatenating pages
 * in order reproduces the playbook exactly.
 */
export function skillChunk(content: string, offset = 0, size = SKILL_CHUNK_CHARS): SkillChunk {
  const totalChars = content.length;
  const start = Math.min(Math.max(Math.trunc(offset) || 0, 0), totalChars);
  const limit = Math.max(1, Math.trunc(size) || SKILL_CHUNK_CHARS);
  let end = Math.min(start + limit, totalChars);
  if (end < totalChars) {
    const newline = content.lastIndexOf("\n", end - 1);
    if (newline > start + limit * 0.8) end = newline + 1;
  }
  return {
    text: content.slice(start, end),
    offset: start,
    nextOffset: end < totalChars ? end : null,
    totalChars,
  };
}

/** Catalogue entry plus full text for one skill id, or null when unknown. */
export async function loadSkill(id: string): Promise<{ entry: LibrarySkillEntry; content: string } | null> {
  const entry = getLibrarySkill(id);
  if (!entry) return null;
  const content = await loadSkillContent(id);
  if (!content) return null;
  return { entry, content };
}
