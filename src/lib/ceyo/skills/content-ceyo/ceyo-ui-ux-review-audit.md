# UI/UX review and audit (Ceyo)

Use this playbook when the user shares a screenshot, link or app and asks for
a design review, UX critique, "make it better/professional", or why something
feels confusing. To design from scratch use `ceyo-ui-ux-design` instead; this
playbook judges what exists and returns fixes in priority order.

## 1. Look first, judge second

- Open/inspect the actual screen or screenshot at phone size first. If you
  cannot see it (blocked page, missing file), say so and ask for a screenshot
  instead of reviewing from memory or guessing the layout.
- Name the surface and its one primary job in one sentence — most findings
  hang off whether the screen helps that job.

## 2. Heuristic pass (in this order)

1. **Hierarchy:** can you tell in 2 seconds what matters most and what to do
   next? One primary action, title ≠ body, nothing competing at equal weight.
2. **Clarity:** labels say what happens ("Save notes", not "OK"); errors say
   how to fix them; empty states invite the first action instead of showing
   a blank void.
3. **Layout & spacing:** consistent margins, aligned edges, spacing rhythm,
   no crowding, no orphan elements, no horizontal scroll on mobile.
4. **Typography & readability:** readable sizes (body ≥14px on web, ≥16px
   preferred for mobile body text), line length, weight used for hierarchy.
5. **Colour & contrast:** AA contrast for text (4.5:1 body, 3:1 large) —
   verify each pair with the color_contrast tool (find_tools), never by
   eye — colour never the only status signal, one accent doing one job.
6. **Touch & interaction:** tap targets ≥44px, destructive actions separated
   and confirmed, visible focus, loading/empty/error/success states present.
7. **Consistency:** same button style, radius, icon style and spacing recipe
   everywhere; system patterns (back, close, search) where users expect them.
8. **Motion & feedback:** every action acknowledges immediately; animation is
   short, purposeful and disabled under `prefers-reduced-motion`.

## 3. Report format

- Lead with the verdict in one line, then findings grouped by severity:
  **Blocking** (confusing, unusable, inaccessible), **Important** (friction,
  inconsistency), **Polish** (detail that raises quality).
- Each finding: what is wrong, where (screen/element), why it hurts the
  user's job, and the concrete fix (value, not "make it nicer" — e.g.
  "raise body text from 12px to 16px", "move primary CTA into thumb zone").
- Credit what already works in one short line; a review that only lists
  flaws teaches nothing.
- Never invent metrics, conversion claims or research facts. Heuristics and
  visible evidence only; say "unknown" when you did not test with real users.

## 4. Fix when asked, then re-look

- If asked to fix it, apply the Blocking + Important fixes in the real file,
  re-screenshot phone and desktop, and confirm each fix visually before
  claiming it is resolved. Report anything you could not verify honestly.
- Keep the user's brand and content; restyling is not permission to rewrite
  their copy, prices or claims.

## 5. Deliver

Short verdict, severity-grouped fixes with the reasoning, then — if fixes
were requested — the updated file/link and what changed. End with the single
highest-impact next improvement to offer, not a long wish list.
