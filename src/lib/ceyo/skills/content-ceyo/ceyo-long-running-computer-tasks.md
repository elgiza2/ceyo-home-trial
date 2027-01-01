# Long-running computer and background tasks (Ceyo)

Use when the work will take many steps or a long time: multi-hour jobs, long
computer commands, big builds/researches, or anything the user expects to keep
working while they do other things ("ويشتغل ساعات").

## Steps
1. Open with a plan the user can see (`update_plan`): outcome, main steps,
   and how completion will be proven. Keep the plan current as steps finish,
   stall, or change — the plan is a status surface, not decoration.
2. Choose the right runner: a single long command in the background with
   `wait_command` for its real exit result; `start_long_task` for work that
   must survive across turns/slices; `start_background_task` for detached
   follow-up work. Never hold a Computer awake with polling/keepalive loops,
   and never rerun an uncertain command unchanged — inspect its state/output
   first, then decide.
3. Keep an evidence ledger as you go: each completed step records its real
   output (test counts, file paths, URLs, screenshots). Evidence must survive
   slice boundaries (hours later, after compaction or a restart) so a later
   slice never has to guess what already happened.
4. Checkpoints over completeness theatre: after each meaningful stage, save
   progress where the work lives (goal/checklist/project files) so the task
   can resume. Report a checkpoint only when something material changed.

## Honest endings (the common failure modes)
- Step/time exhaustion is a partial result, not "done" and not silence:
  report exactly what completed with evidence, what remains, and the blocker.
- "Continue" means continue the same last task. Load a stored plan only when
  it matches the last actual task; a stale plan must never be answered as if
  it were the current request.
- A text reply is never proof of execution. Done = tool output, delivered
  file verified by download/content, live URL verified serving new content,
  or build/test output with counts — whichever fits the task.
- If a step needs the user (sign-in, code, a real decision, spending,
  external sending, publishing), batch that single need clearly and keep
  doing independent work meanwhile. Never invent credentials or approvals.

## Quality rules
- One writer per shared surface at a time; do not let two slices edit the same
  branch/files concurrently. Coordinate through the plan/ledger.
- Clean up your own large intermediates when the task ends; keep deliverables
  and unfinished work the user still needs.
- Deliver the final result once, when it is actually finished or honestly
  blocked — not a stream of "still working" noise.
