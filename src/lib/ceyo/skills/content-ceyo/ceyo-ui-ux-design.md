# UI/UX design (Ceyo)

Use this playbook when the user asks to design a screen, app, website, landing
page, dashboard, flow, widget or design system — or to make something look
professional, modern, clean or mobile-friendly. It is the umbrella workflow;
for a specialised imported design playbook (a specific visual style, icon set
or framework), call `find_skills` first and load the best match, then apply
the checks below on top. Never copy a reference design pixel-for-pixel unless
the user supplied it and asked for that.

## 1. Frame the surface before drawing anything

- Confirm from the request: platform (phone app, mobile web, desktop web,
  in-chat widget), primary user, the one job this screen must do, and any real
  brand inputs (logo, colours, fonts, screenshots). Ask only when one of these
  changes the design materially; otherwise state your assumptions in one line
  and proceed.
- If the user gave a reference (screenshot, link, app), open/read it first and
  name what you are borrowing: layout pattern, hierarchy, density — not just
  "inspired by".

## 2. Research quickly, from opened sources only

- Look at 2-3 real references for this exact surface type (opened pages,
  screenshots or store listings) and note the patterns that recur: header
  pattern, card density, navigation placement, CTA style.
- Never invent competitor facts, metrics or claims. If a reference cannot be
  opened, say so and design from the patterns you could verify.

## 3. Define tokens before components

Write the small token set down in the delivered file or a short note:
- Colour: background, surface, text, muted text, accent, danger/success —
  each with a job. Check text contrast reaches WCAG AA (4.5:1 body text,
  3:1 large text) with the color_contrast tool (find_tools) — compute
  the ratio for every text/background pair you ship, never estimate it;
  never put grey text on a busy/photo background.
- Type: one scale (e.g. 28/20/16/14/12), one family stack, weights only for
  hierarchy: title > body > caption, never colour-as-hierarchy alone.
- Space: a 4pt/8pt spacing scale; radius scale (small/medium/large/pill);
  one shadow recipe for raised surfaces only.
- If a real brand kit exists, use its tokens; otherwise pick a restrained
  palette with one accent and say it is a starter system the user can restyle.

## 4. Layout: hierarchy first, decoration last

- Mobile first: one primary action visible without scrolling where the job
  allows; thumb-zone placement for the main CTA; no horizontal scroll.
- One clear reading order: title → key content → action. Group related items
  with spacing before borders/dividers; align everything to the spacing grid.
- Cap line length (about 45-75 characters on desktop), keep tap targets at
  least 44px, and leave breathing room — density is a feature, crowding is a bug.
- Responsive rules written down: breakpoints, what stacks, what hides, and
  max content width. Desktop is the mobile layout expanded, not stretched.

## 5. Components and every state

For each interactive element, cover the states a user actually hits:
default, hover/focus (visible keyboard focus ring), active/pressed,
disabled, loading (skeleton or spinner, never a frozen blank), empty,
error (message + retry), and success confirmation. Icon buttons need labels
or tooltips; inputs need visible labels, helper text and error text that says
how to fix it — never placeholder-as-label.

## 6. Accessibility and motion basics

- Colour is never the only signal (add icon/text for status).
- Focus order matches reading order; modals trap focus and close with Esc.
- Respect `prefers-reduced-motion`: no essential information in animation only.
- Images that carry meaning get alt text; decorative ones are hidden from AT.

## 7. Build, look, iterate

- Build the real thing in the file/app/site — not a description of it.
- Screenshot it at phone size (about 390px wide) and desktop size, then
  actually look: alignment, spacing rhythm, contrast, truncation, overflow,
  tap-target sizes. Fix what you see and re-screenshot. Two look/fix rounds
  minimum for anything user-facing; say plainly if a round was impossible.
- Never claim "pixel-perfect", "matches the reference" or "looks great" from
  code alone — only from the screenshots you inspected.

## 8. Deliver

Deliver the real file/link plus a short note: the token choices, the states
covered, the sizes you verified at, and what to ask next to restyle it
(palette, density, font). No stock-photo filler, no fake testimonials, no
invented ratings or logos.
