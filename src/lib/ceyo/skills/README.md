# Ceyo skill library

The Ceyo agent's built-in skill playbooks: **375** in total — **353** of the
**358** playbooks found in Muse's skill library (301 custom + 52 system; the 5
not imported are listed in `SKIPPED.md`, all five only work inside Muse
itself) plus **22 original Ceyo playbooks** written for Ceyo bots
(`ceyoPlaybooks.ts` + `content-ceyo/`: sourced research reports, spreadsheets
and budgets, marketing plans, Arabic copywriting, file analysis, meetings and
follow-up, customer support, study coach, travel planning, health and fitness
basics, video, images, files, programming, apps, websites, long tasks, Reddit and X,
UI/UX design and review).

## How the agent uses them

The agent does **not** get all 375 playbooks in its prompt — that would be
~2.6 MB of text on every turn. Instead it works on demand, exactly like the
existing `find_tools` catalogue:

1. The system prompt (`src/lib/ceyo/prompt.ts`) tells the agent it has a
   375-playbook library and to search it when a task matches a specialised
   workflow.
2. `find_skills` (in `src/lib/ceyo/agentLoop.server.ts`) searches the merged
   catalogue in `library.ts` — the generated `index.ts` plus the Ceyo
   originals in `ceyoPlaybooks.ts` — and returns the best 5 matches.
3. `load_skill` loads the one matching playbook's full text from
   `content/<id>.md` or `content-ceyo/<id>.md` (lazy `?raw` import, one chunk
   per skill) and the agent follows its steps using its own Ceyo tools.

This is separate from the per-bot custom skills in the `bot_skills` database
table (taught by the owner in BotBrain, appended to the prompt, capped at 30
per chat). The library needs no bot, no database row and no owner setup: every
bot — primary, specialist, group member and delegated bot — gets it through
`runAgentLoop`.

## Files

- `index.ts` — GENERATED catalogue (metadata only). Regenerate, don't edit.
- `content/<id>.md` — verbatim copy of each imported skill's `SKILL.md`.
- `ceyoPlaybooks.ts` + `content-ceyo/<id>.md` — Ceyo's own original playbooks
  (hand-written; add new ones here, never in `content/`).
- `library.ts` — merges both catalogues for search/lookup.
- `loader.ts` — lazy loader for one playbook's full text (both folders).
- `skills.test.ts` — catalogue + loader tests.
- `SKIPPED.md` — the 5 skipped skills and why.

## Organization map

- **One source of truth for the total:** `LIBRARY_SKILL_COUNT` in
  `library.ts` (= `SKILL_COUNT` + `CEYO_PLAYBOOKS.length`). `prompt.ts` and
  the `find_skills` description template it instead of hard-coding a number;
  this README and `AGENTS.md` repeat the current total, and `skills.test.ts`
  fails if they drift apart.
- **Generated vs hand-written:** `index.ts`, `content/` and `SKIPPED.md` are
  regenerated; `ceyoPlaybooks.ts`, `content-ceyo/`, `library.ts`,
  `loader.ts`, this README and `skills.test.ts` are hand-written and survive
  regeneration.
- **Ceyo-original taxonomy (22):** coding 4 (programming, apps, websites,
  long-running computer tasks), data 3 (spreadsheets/budgets, file analysis,
  file creation & delivery), business 3 (marketing plan, meetings/follow-up,
  customer support), language 2 (Arabic copywriting, study coach), media 2
  (video montage, images), research 2 (sourced reports, internal browser),
  social 2 (Reddit, X), design 2 (UI/UX design, UI/UX review and audit),
  travel 1, health 1. Every original carries English +
  Arabic keywords and a `# <name> (Ceyo)` heading — `skills.test.ts` enforces
  both, plus the category set above.
- **Adding a playbook:** (1) write `content-ceyo/<id>.md` starting with
  `# <name> (Ceyo)`; (2) register it in `ceyoPlaybooks.ts` with English +
  Arabic keywords and an existing category; (3) add English + Arabic
  `find_skills` cases to `skills.test.ts`; (4) the counts update themselves —
  fix any doc/test totals that fail.

## Regenerating

```sh
python3 ~/workspace/ceyo-skills-package/generate.py
```

Sources are read-only (`~/workspace/custom-skills`, `/opt/muse/skills`).
Regeneration rewrites `index.ts`, `content/` and `SKIPPED.md`; `loader.ts`,
`library.ts`, `ceyoPlaybooks.ts`, `content-ceyo/`, `README.md` and
`skills.test.ts` are hand-written and kept — the Ceyo originals survive
regeneration untouched. Note: regeneration imports *every* skill currently in
the source folders, so review new source skills (some are Muse-internal)
before running it; do not regenerate just to add a Ceyo playbook.

## Adaptation note

These playbooks were written for Muse. Where one names a Muse-only tool, the
agent must use the Ceyo equivalent and never claim the Muse tool exists:

| Playbook says | Ceyo equivalent |
|---|---|
| `muse.skill_search` / `muse.connector_search` | `find_skills` / `find_integration_tools`, `list_connected_accounts` |
| `browser.browse` / `browser.search` / `browser.open` | `browser` tool, `web_search`, `read_url` |
| `muse.db`, `muse.memory_search` | `run_code`, `list_memories`, `remember` / `forget` |
| `subscription-status` / `muse-feedback` commands | not available — those 5 skills are skipped, see `SKIPPED.md` |
| running a command on the Muse VM | `run_code` on the agent's own cloud computer |

Supporting files some playbooks reference (scripts, reference docs) were not
copied — only the `SKILL.md` playbook itself. If a playbook tells the agent to
read a `references/` file that isn't in `content/`, the agent follows the
playbook's steps with its own tools instead of failing.
